from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.agent import AdkImpactAnalyzer
from app.config import get_settings
from app.gmail import GmailGateway, GmailNotConfigured
from app.orchestrator import ScenarioOrchestrator
from app.pubsub import decode_push_envelope
from app.store import build_store

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

settings = get_settings()
store = build_store(settings)
gmail = GmailGateway(settings)
analyzer = AdkImpactAnalyzer(settings)
orchestrator = ScenarioOrchestrator(settings, store, analyzer, gmail)
oauth_states: set[str] = set()

app = FastAPI(
    title="Bureaucracy OS",
    description="Policy-bound administrative agent for a synthetic international student.",
    version="0.1.0",
)

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class EventRequest(BaseModel):
    event_id: str | None = None


@app.get("/", include_in_schema=False)
async def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/healthz")
@app.get("/api/health")
async def healthz() -> dict:
    return {
        "status": "ok",
        "project": settings.google_cloud_project,
        "model": settings.gemini_model,
        "state_backend": settings.state_backend,
    }


@app.get("/api/state")
async def get_state():
    return await store.get()


@app.post("/api/reset")
async def reset_state():
    return await store.reset()


@app.post("/api/events/orientation-change")
async def orientation_change(request: EventRequest | None = None):
    event_id = request.event_id if request and request.event_id else None
    if event_id:
        return await orchestrator.process_orientation_change(event_id)
    return await orchestrator.process_orientation_change()


@app.post("/api/events/university-reply")
async def university_reply(request: EventRequest | None = None):
    event_id = request.event_id if request and request.event_id else None
    if event_id:
        return await orchestrator.process_university_reply(event_id)
    return await orchestrator.process_university_reply()


@app.post("/api/actions/{action_id}/approve")
async def approve_action(action_id: str):
    try:
        return await orchestrator.approve(action_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Unknown action") from exc


@app.post("/api/pubsub/events", status_code=204)
async def pubsub_event(request: Request):
    payload = decode_push_envelope(await request.json())
    event_type = payload.get("event_type")
    event_id = payload.get("event_id")
    if event_type == "orientation_change":
        await orchestrator.process_orientation_change(event_id)
    elif event_type == "university_reply":
        await orchestrator.process_university_reply(event_id)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported event type: {event_type}")
    return None


@app.get("/api/integrations/gmail")
async def gmail_status():
    if not gmail.configured:
        return {"configured": False, "connected": False, "email": None}
    try:
        email = gmail.connected_email()
        return {"configured": True, "connected": bool(email), "email": email}
    except Exception as exc:
        logger.warning("Could not inspect Gmail connection: %s", exc)
        return {"configured": True, "connected": False, "email": None}


@app.get("/auth/gmail/start")
async def gmail_auth_start():
    try:
        url, state = gmail.authorization_url()
    except GmailNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    oauth_states.add(state)
    return RedirectResponse(url)


@app.get("/auth/gmail/callback")
async def gmail_auth_callback(request: Request, state: str):
    if state not in oauth_states:
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state.")
    oauth_states.discard(state)
    gmail.exchange_code(str(request.url), state)
    scenario = await store.get()
    email = gmail.connected_email()
    scenario.integrations["gmail"] = {"status": "connected", "email": email}
    await store.save(scenario)
    return RedirectResponse(url="/?gmail=connected")


@app.exception_handler(GmailNotConfigured)
async def gmail_not_configured_handler(_: Request, exc: GmailNotConfigured):
    return JSONResponse(status_code=503, content={"detail": str(exc)})
