from unittest.mock import patch

from app.config import Settings
from app.gmail import GmailGateway


def gateway() -> GmailGateway:
    return GmailGateway(
        Settings(
            gmail_client_id="client.apps.googleusercontent.com",
            gmail_client_secret="test-secret",
        )
    )


def test_oauth_state_is_signed_and_time_limited():
    with patch("app.gmail.time.time", return_value=1_800_000_000):
        state = gateway()._signed_state()
        assert gateway().valid_state(state)

    with patch("app.gmail.time.time", return_value=1_800_000_601):
        assert not gateway().valid_state(state)


def test_oauth_state_rejects_tampering():
    state = gateway()._signed_state()
    assert not gateway().valid_state(f"{state[:-1]}0")
