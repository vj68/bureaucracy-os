from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, Field


class NodeStatus(StrEnum):
    COMPLETE = "complete"
    READY = "ready"
    WATCH = "watch"
    CONFLICT = "conflict"
    PENDING_APPROVAL = "pending_approval"


class EvidenceKind(StrEnum):
    OFFICIAL_FACT = "official_fact"
    INSTITUTION_REQUIREMENT = "institution_requirement"
    USER_FACT = "user_fact"
    INFERENCE = "inference"
    UNKNOWN = "unknown"


class ActionStatus(StrEnum):
    PROPOSED = "proposed"
    ALLOWED = "allowed"
    EXECUTED = "executed"
    VERIFIED = "verified"
    REQUIRES_APPROVAL = "requires_approval"
    BLOCKED = "blocked"
    SUPERSEDED = "superseded"


class PolicyOutcome(StrEnum):
    ALLOW = "allow"
    REQUIRE_APPROVAL = "require_approval"
    DENY = "deny"


class SourceEvidence(BaseModel):
    id: str
    title: str
    kind: EvidenceKind
    issuer: str
    excerpt: str
    page: str | None = None
    url: str | None = None
    synthetic: bool = True


class ObligationNode(BaseModel):
    id: str
    label: str
    category: str
    status: NodeStatus
    summary: str
    source_ids: list[str] = Field(default_factory=list)
    deadline: str | None = None
    confidence: Literal["high", "medium", "low"] = "high"
    x: float = 0
    y: float = 0


class DependencyEdge(BaseModel):
    source: str
    target: str
    relation: str


class UserPolicy(BaseModel):
    max_autonomous_spend_usd: float = 100
    allow_email_to_domains: list[str] = Field(default_factory=lambda: ["northstar.edu"])
    require_approval_for_legal_submission: bool = True
    require_approval_for_irreversible_action: bool = True
    require_source_for_consequential_claim: bool = True


class ActionProposal(BaseModel):
    id: str
    kind: str
    title: str
    description: str
    recipient: str | None = None
    cost_usd: float = 0
    legal_submission: bool = False
    irreversible: bool = False
    source_ids: list[str] = Field(default_factory=list)
    related_node_ids: list[str] = Field(default_factory=list)
    status: ActionStatus = ActionStatus.PROPOSED
    policy_outcome: PolicyOutcome | None = None
    policy_rule: str | None = None
    external_id: str | None = None


class TimelineEvent(BaseModel):
    id: str
    event_type: str
    title: str
    detail: str
    created_at: datetime
    status: Literal["received", "processing", "completed", "duplicate", "waiting"]
    source_id: str | None = None


class AgentTrace(BaseModel):
    step: str
    agent: str
    detail: str
    status: Literal["complete", "running", "blocked"] = "complete"
    model: str | None = None


class ScenarioMetrics(BaseModel):
    obligations: int = 0
    affected: int = 0
    conflicts: int = 0
    auto_resolved: int = 0
    decisions_needed: int = 0
    duplicate_actions_prevented: int = 0


class Persona(BaseModel):
    name: str
    summary: str
    route: str
    arrival: str
    program_start: str


class ScenarioState(BaseModel):
    scenario_id: str = "priya-us-grad-2026"
    version: int = 1
    phase: Literal["ready", "change_detected", "inquiry_sent", "reply_received"] = "ready"
    persona: Persona
    policy: UserPolicy = Field(default_factory=UserPolicy)
    sources: list[SourceEvidence]
    nodes: list[ObligationNode]
    edges: list[DependencyEdge]
    actions: list[ActionProposal] = Field(default_factory=list)
    events: list[TimelineEvent] = Field(default_factory=list)
    traces: list[AgentTrace] = Field(default_factory=list)
    processed_event_ids: list[str] = Field(default_factory=list)
    metrics: ScenarioMetrics = Field(default_factory=ScenarioMetrics)
    integrations: dict[str, Any] = Field(default_factory=dict)
    updated_at: datetime

