from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_ui_are_available():
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json()["project"] == "bureaucracy-os"

    response = client.get("/")
    assert response.status_code == 200
    assert "Bureaucracy OS" in response.text
    assert "Life, without the paperwork maze" in response.text


def test_state_endpoint_returns_evidence_backed_fixture():
    client.post("/api/reset")
    response = client.get("/api/state")
    assert response.status_code == 200
    state = response.json()
    assert state["scenario_id"] == "priya-us-grad-2026"
    assert len(state["nodes"]) == 12
    assert len(state["sources"]) == 6
