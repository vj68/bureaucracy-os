from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Bureaucracy OS"
    environment: str = "development"
    google_cloud_project: str = "bureaucracy-os"
    # Gemini 3.7 Flash is served through Vertex AI's global endpoint. The app
    # runtime and persistent resources remain regionally pinned to us-central1.
    google_cloud_location: str = "global"
    google_genai_use_vertexai: bool = True
    gemini_model: str = "gemini-3.7-flash"
    state_backend: str = "memory"
    pubsub_enabled: bool = False
    pubsub_topic: str = "bureaucracy-events"
    gmail_enabled: bool = False
    gmail_client_id: str | None = None
    gmail_client_secret: str | None = None
    gmail_redirect_uri: str = "http://localhost:8080/auth/gmail/callback"
    gmail_token_file: str = "gmail_token.json"
    gmail_token_secret: str | None = None
    university_demo_email: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
