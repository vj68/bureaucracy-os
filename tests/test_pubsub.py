import base64
import json

import pytest

from app.pubsub import decode_push_envelope


def test_decodes_pubsub_push_envelope_and_preserves_message_id():
    payload = {"event_type": "orientation_change"}
    envelope = {
        "message": {
            "messageId": "event-123",
            "data": base64.b64encode(json.dumps(payload).encode()).decode(),
        }
    }
    decoded = decode_push_envelope(envelope)
    assert decoded == {"event_type": "orientation_change", "event_id": "event-123"}


def test_rejects_missing_message_data():
    with pytest.raises(ValueError):
        decode_push_envelope({"message": {}})

