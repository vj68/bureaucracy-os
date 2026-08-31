from __future__ import annotations

import base64
import json
from typing import Any


def decode_push_envelope(envelope: dict[str, Any]) -> dict[str, Any]:
    message = envelope.get("message")
    if not isinstance(message, dict):
        raise ValueError("Missing Pub/Sub message envelope.")
    encoded = message.get("data")
    if not encoded:
        raise ValueError("Pub/Sub message contains no data.")
    payload = json.loads(base64.b64decode(encoded).decode("utf-8"))
    payload.setdefault("event_id", message.get("messageId"))
    return payload

