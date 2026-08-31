from __future__ import annotations

import json
import logging
import os
from uuid import uuid4

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.models import Gemini
from google.adk.runners import InMemoryRunner
from google.genai import types
from pydantic import BaseModel

from app.config import Settings
from app.domain import ScenarioState

logger = logging.getLogger(__name__)


class ImpactAssessment(BaseModel):
    summary: str
    affected_node_ids: list[str]
    causal_chain: list[str]
    safe_action: str
    protected_action: str
    uncertainty: str | None = None


def build_agent(settings: Settings) -> tuple[Agent, App]:
    os.environ.setdefault("GOOGLE_CLOUD_PROJECT", settings.google_cloud_project)
    os.environ.setdefault("GOOGLE_CLOUD_LOCATION", settings.google_cloud_location)
    os.environ.setdefault(
        "GOOGLE_GENAI_USE_VERTEXAI", str(settings.google_genai_use_vertexai).lower()
    )
    root_agent = Agent(
        name="bureaucracy_impact_agent",
        description="Explains evidence-backed consequences of administrative changes.",
        model=Gemini(
            model=settings.gemini_model,
            retry_options=types.HttpRetryOptions(attempts=3),
        ),
        instruction="""
You are the impact-analysis component of Bureaucracy OS. You receive a synthetic
international-student dependency graph and a changed institution message.

Rules:
- Work only from supplied source excerpts and graph edges.
- Never invent a legal or immigration requirement.
- Separate an institution requirement from your inference.
- Identify the smallest affected subgraph.
- Recommend a reversible, zero-cost clarification before costly changes.
- Do not authorize or execute an action. Deterministic application policy owns authority.
- If the evidence is insufficient, state the uncertainty.
""".strip(),
        output_schema=ImpactAssessment,
        # Root agents run in task mode in ADK 2.x. `single_turn` is reserved
        # for child agents invoked by another workflow or AgentTool.
        mode="task",
    )
    return root_agent, App(name="app", root_agent=root_agent)


class AdkImpactAnalyzer:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.root_agent, self.app = build_agent(settings)
        self.runner = InMemoryRunner(app=self.app)

    async def analyze(self, state: ScenarioState, event_excerpt: str) -> tuple[ImpactAssessment, bool]:
        prompt = self._build_prompt(state, event_excerpt)
        session_id = f"impact-{uuid4().hex}"
        try:
            await self.runner.session_service.create_session(
                app_name=self.app.name,
                user_id="demo-user",
                session_id=session_id,
            )
            final_output = None
            final_text = None
            message = types.Content(role="user", parts=[types.Part(text=prompt)])
            async for event in self.runner.run_async(
                user_id="demo-user",
                session_id=session_id,
                new_message=message,
            ):
                if event.output is not None:
                    final_output = event.output
                if event.content and event.content.parts:
                    text_parts = [part.text for part in event.content.parts if part.text]
                    if text_parts:
                        final_text = "".join(text_parts)
            if isinstance(final_output, ImpactAssessment):
                return final_output, True
            if isinstance(final_output, dict):
                return ImpactAssessment.model_validate(final_output), True
            if final_text:
                return ImpactAssessment.model_validate_json(final_text), True
            raise RuntimeError("ADK returned no structured impact assessment.")
        except Exception as exc:  # Keep the deterministic demo operable during cloud outages.
            logger.warning("ADK analysis unavailable; using validated fixture: %s", exc)
            return self.fallback_assessment(), False

    def _build_prompt(self, state: ScenarioState, event_excerpt: str) -> str:
        compact_state = {
            "persona": state.persona.model_dump(),
            "nodes": [
                {
                    "id": node.id,
                    "label": node.label,
                    "deadline": node.deadline,
                    "source_ids": node.source_ids,
                }
                for node in state.nodes
            ],
            "edges": [edge.model_dump() for edge in state.edges],
            "sources": [
                {"id": source.id, "kind": source.kind, "excerpt": source.excerpt}
                for source in state.sources
            ],
        }
        return (
            "Analyze this changed institution message against the supplied graph.\n\n"
            f"CHANGED MESSAGE:\n{event_excerpt}\n\n"
            f"STATE:\n{json.dumps(compact_state, default=str)}"
        )

    @staticmethod
    def fallback_assessment() -> ImpactAssessment:
        return ImpactAssessment(
            summary=(
                "Orientation now precedes Priya's booked arrival. Travel, pickup, housing, "
                "and international check-in must be evaluated before changing the flight."
            ),
            affected_node_ids=[
                "orientation",
                "arrival",
                "airport-pickup",
                "housing",
                "student-checkin",
            ],
            causal_chain=[
                "Orientation moved from Aug 25 to Aug 23",
                "Booked arrival remains Aug 24",
                "Changing arrival would affect pickup and housing",
                "International check-in needs an institution-confirmed alternative",
            ],
            safe_action="Ask the university for an alternate check-in path.",
            protected_action="Do not change the $185 flight without Priya's approval.",
            uncertainty="The supplied documents do not state the late-arrival exception.",
        )


_default_settings = Settings()
root_agent, app = build_agent(_default_settings)
