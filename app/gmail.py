from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from email.message import EmailMessage
from pathlib import Path
from typing import Any

from google.api_core.exceptions import NotFound
from google.auth.transport.requests import Request
from google.cloud import secretmanager
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

from app.config import Settings

GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.readonly",
]


class GmailNotConfigured(RuntimeError):
    pass


class GmailGateway:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def configured(self) -> bool:
        return bool(self.settings.gmail_client_id and self.settings.gmail_client_secret)

    def client_config(self) -> dict[str, Any]:
        if not self.configured:
            raise GmailNotConfigured("Gmail OAuth client ID and secret are not configured.")
        return {
            "web": {
                "client_id": self.settings.gmail_client_id,
                "client_secret": self.settings.gmail_client_secret,
                "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                "token_uri": "https://oauth2.googleapis.com/token",
                "redirect_uris": [self.settings.gmail_redirect_uri],
            }
        }

    def authorization_url(self) -> tuple[str, str]:
        flow = Flow.from_client_config(
            self.client_config(), scopes=GMAIL_SCOPES, redirect_uri=self.settings.gmail_redirect_uri
        )
        state = self._signed_state()
        url, _ = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
            state=state,
        )
        return url, state

    def _signed_state(self) -> str:
        if not self.settings.gmail_client_secret:
            raise GmailNotConfigured("Gmail OAuth client secret is not configured.")
        payload = f"{int(time.time())}.{secrets.token_urlsafe(24)}"
        signature = hmac.new(
            self.settings.gmail_client_secret.encode(), payload.encode(), hashlib.sha256
        ).hexdigest()
        return f"{payload}.{signature}"

    def valid_state(self, state: str, max_age_seconds: int = 600) -> bool:
        if not self.settings.gmail_client_secret:
            return False
        try:
            timestamp_text, nonce, supplied_signature = state.split(".", 2)
            timestamp = int(timestamp_text)
        except (TypeError, ValueError):
            return False
        payload = f"{timestamp}.{nonce}"
        expected_signature = hmac.new(
            self.settings.gmail_client_secret.encode(), payload.encode(), hashlib.sha256
        ).hexdigest()
        age = int(time.time()) - timestamp
        return 0 <= age <= max_age_seconds and hmac.compare_digest(
            supplied_signature, expected_signature
        )

    def exchange_code(self, full_authorization_response: str, state: str) -> Credentials:
        flow = Flow.from_client_config(
            self.client_config(),
            scopes=GMAIL_SCOPES,
            state=state,
            redirect_uri=self.settings.gmail_redirect_uri,
        )
        flow.fetch_token(authorization_response=full_authorization_response)
        self.save_credentials(flow.credentials)
        return flow.credentials

    def load_credentials(self) -> Credentials | None:
        token_json = os.getenv("GMAIL_TOKEN_JSON")
        if not token_json and self.settings.gmail_token_secret:
            token_json = self._load_secret_token()
        if token_json:
            info = json.loads(token_json)
            credentials = Credentials.from_authorized_user_info(info, GMAIL_SCOPES)
        else:
            path = Path(self.settings.gmail_token_file)
            if not path.exists():
                return None
            credentials = Credentials.from_authorized_user_file(path, GMAIL_SCOPES)
        if credentials.expired and credentials.refresh_token:
            credentials.refresh(Request())
            self.save_credentials(credentials)
        return credentials

    def save_credentials(self, credentials: Credentials) -> None:
        token_json = credentials.to_json()
        if self.settings.gmail_token_secret:
            client = secretmanager.SecretManagerServiceClient()
            parent = (
                f"projects/{self.settings.google_cloud_project}/secrets/"
                f"{self.settings.gmail_token_secret}"
            )
            client.add_secret_version(
                request={"parent": parent, "payload": {"data": token_json.encode()}}
            )
            return
        Path(self.settings.gmail_token_file).write_text(token_json, encoding="utf-8")

    def _load_secret_token(self) -> str | None:
        client = secretmanager.SecretManagerServiceClient()
        name = (
            f"projects/{self.settings.google_cloud_project}/secrets/"
            f"{self.settings.gmail_token_secret}/versions/latest"
        )
        try:
            response = client.access_secret_version(request={"name": name})
        except NotFound:
            return None
        return response.payload.data.decode()

    def connected_email(self) -> str | None:
        credentials = self.load_credentials()
        if not credentials:
            return None
        service = build("gmail", "v1", credentials=credentials, cache_discovery=False)
        profile = service.users().getProfile(userId="me").execute()
        return profile.get("emailAddress")

    def send(self, *, to: str, subject: str, body: str) -> dict[str, Any]:
        credentials = self.load_credentials()
        if not credentials:
            raise GmailNotConfigured("Connect Gmail before sending an external message.")
        message = EmailMessage()
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)
        encoded = base64.urlsafe_b64encode(message.as_bytes()).decode()
        service = build("gmail", "v1", credentials=credentials, cache_discovery=False)
        return service.users().messages().send(userId="me", body={"raw": encoded}).execute()
