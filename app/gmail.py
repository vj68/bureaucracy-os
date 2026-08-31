from __future__ import annotations

import base64
import json
import os
from email.message import EmailMessage
from pathlib import Path
from typing import Any

from google.auth.transport.requests import Request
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
        url, state = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
        )
        return url, state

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
        Path(self.settings.gmail_token_file).write_text(credentials.to_json(), encoding="utf-8")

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

