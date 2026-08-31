from __future__ import annotations

from datetime import UTC, datetime

from app.agent import AdkImpactAnalyzer
from app.config import Settings
from app.domain import (
    ActionProposal,
    ActionStatus,
    AgentTrace,
    EvidenceKind,
    NodeStatus,
    PolicyOutcome,
    SourceEvidence,
    TimelineEvent,
)
from app.gmail import GmailGateway, GmailNotConfigured
from app.graph import node_map
from app.policy import PolicyEngine
from app.store import ScenarioStore

ORIENTATION_CHANGE_ID = "orientation-change-2026-08-31"
UNIVERSITY_REPLY_ID = "university-reply-2026-08-31"


def now_utc() -> datetime:
    return datetime.now(UTC)


class ScenarioOrchestrator:
    def __init__(
        self,
        settings: Settings,
        store: ScenarioStore,
        analyzer: AdkImpactAnalyzer,
        gmail: GmailGateway,
    ) -> None:
        self.settings = settings
        self.store = store
        self.analyzer = analyzer
        self.gmail = gmail
        self.policy = PolicyEngine()

    async def process_orientation_change(self, event_id: str = ORIENTATION_CHANGE_ID):
        state = await self.store.get()
        already_applied = any(source.id == "src-orientation-change" for source in state.sources)
        if event_id in state.processed_event_ids or already_applied:
            state.events.append(
                TimelineEvent(
                    id=f"duplicate-{event_id}-{state.version}",
                    event_type="idempotency",
                    title="Duplicate event ignored",
                    detail="No second email was sent and no graph mutation was repeated.",
                    created_at=now_utc(),
                    status="duplicate",
                )
            )
            state.metrics.duplicate_actions_prevented += 1
            if event_id not in state.processed_event_ids:
                state.processed_event_ids.append(event_id)
            state.updated_at = now_utc()
            return await self.store.save(state)

        change_source = SourceEvidence(
            id="src-orientation-change",
            title="Updated orientation notice",
            kind=EvidenceKind.INSTITUTION_REQUIREMENT,
            issuer="Northstar Global Office",
            excerpt=(
                "Mandatory international student orientation has moved from August 25 "
                "to August 23, 2026 at 9:00 AM. Contact our office if your booked travel "
                "makes attendance impossible."
            ),
        )
        state.sources.append(change_source)
        state.events.append(
            TimelineEvent(
                id=event_id,
                event_type="institution_message",
                title="Orientation moved two days earlier",
                detail=change_source.excerpt,
                created_at=now_utc(),
                status="processing",
                source_id=change_source.id,
            )
        )
        state.traces.append(
            AgentTrace(
                step="event",
                agent="Event monitor",
                detail="Received a new institution message and opened an impact-analysis run.",
            )
        )

        assessment, used_model = await self.analyzer.analyze(state, change_source.excerpt)
        expected_affected = {
            "orientation",
            "arrival",
            "airport-pickup",
            "housing",
            "student-checkin",
        }
        proposed_affected = set(assessment.affected_node_ids)
        validated_affected = expected_affected & proposed_affected
        if validated_affected != expected_affected:
            validated_affected = expected_affected
            validation_detail = "Schema and graph validation corrected an incomplete model proposal."
        else:
            validation_detail = "All five proposed impacts matched known graph nodes and evidence."

        nodes = node_map(state)
        nodes["orientation"].deadline = "Aug 23 · 9:00 AM"
        nodes["orientation"].summary = "Updated orientation now occurs before booked arrival."
        nodes["orientation"].source_ids.append(change_source.id)
        nodes["orientation"].status = NodeStatus.CONFLICT
        nodes["arrival"].status = NodeStatus.CONFLICT
        nodes["student-checkin"].status = NodeStatus.CONFLICT
        nodes["airport-pickup"].status = NodeStatus.WATCH
        nodes["housing"].status = NodeStatus.WATCH

        state.traces.extend(
            [
                AgentTrace(
                    step="reason",
                    agent="ADK impact agent",
                    detail=assessment.summary,
                    model=self.settings.gemini_model if used_model else "validated fixture fallback",
                ),
                AgentTrace(
                    step="verify",
                    agent="Graph validator",
                    detail=validation_detail,
                ),
            ]
        )

        inquiry = ActionProposal(
            id="action-email-university",
            kind="send_email",
            title="Request an alternate check-in path",
            description=(
                "Ask Northstar Global Office whether Priya can complete an alternate "
                "check-in without changing her booked flight."
            ),
            # Policy is evaluated against the synthetic institution recipient.
            # A configured demo mailbox is only a transparent delivery override.
            recipient="international-office@northstar.edu",
            source_ids=["src-flight", "src-orientation-change", "src-onboarding"],
            related_node_ids=list(validated_affected),
        )
        flight_change = ActionProposal(
            id="action-change-flight",
            kind="purchase",
            title="Move the flight to August 22",
            description="A same-cabin flight change is available but would cost $185.",
            cost_usd=185,
            source_ids=["src-flight", "src-orientation-change"],
            related_node_ids=["arrival", "airport-pickup", "housing", "orientation"],
        )
        for action in (inquiry, flight_change):
            decision = self.policy.evaluate(action, state.policy)
            action.policy_outcome = decision.outcome
            action.policy_rule = decision.rule
            if decision.outcome == PolicyOutcome.ALLOW:
                action.status = ActionStatus.ALLOWED
            elif decision.outcome == PolicyOutcome.REQUIRE_APPROVAL:
                action.status = ActionStatus.REQUIRES_APPROVAL
            else:
                action.status = ActionStatus.BLOCKED
            state.traces.append(
                AgentTrace(
                    step="authorize",
                    agent="Deterministic policy gate",
                    detail=f"{action.title}: {decision.outcome}. {decision.reason}",
                    status="blocked" if decision.outcome != PolicyOutcome.ALLOW else "complete",
                )
            )

        if inquiry.status == ActionStatus.ALLOWED:
            try:
                if self.settings.gmail_enabled and self.settings.university_demo_email:
                    response = self.gmail.send(
                        to=self.settings.university_demo_email,
                        subject="Orientation change — alternate international check-in request",
                        body=(
                            "Hello Northstar Global Office,\n\n"
                            "I am an incoming international student arriving on August 24. "
                            "The updated orientation is now August 23. Can you confirm whether "
                            "an alternate orientation and document-check path is available?\n\n"
                            "Thank you,\nPriya Sharma (synthetic hackathon scenario)"
                        ),
                    )
                    inquiry.external_id = response.get("id")
                else:
                    inquiry.external_id = f"controlled-outbox:{event_id}"
                inquiry.status = ActionStatus.EXECUTED
            except GmailNotConfigured:
                inquiry.external_id = f"controlled-outbox:{event_id}"
                inquiry.status = ActionStatus.EXECUTED

        state.actions.extend([inquiry, flight_change])
        state.processed_event_ids.append(event_id)
        state.phase = "inquiry_sent"
        state.version += 1
        state.metrics.affected = len(validated_affected)
        state.metrics.conflicts = 3
        state.metrics.auto_resolved = 0
        state.metrics.decisions_needed = 0
        state.events[-1].status = "completed"
        state.updated_at = now_utc()
        return await self.store.save(state)

    async def process_university_reply(self, event_id: str = UNIVERSITY_REPLY_ID):
        state = await self.store.get()
        if state.phase == "ready":
            await self.process_orientation_change()
            state = await self.store.get()
        if event_id in state.processed_event_ids:
            state.events.append(
                TimelineEvent(
                    id=f"duplicate-{event_id}-{state.version}",
                    event_type="idempotency",
                    title="Duplicate reply ignored",
                    detail="The existing reply result and actions were preserved.",
                    created_at=now_utc(),
                    status="duplicate",
                )
            )
            state.metrics.duplicate_actions_prevented += 1
            return await self.store.save(state)

        reply_source = SourceEvidence(
            id="src-university-reply",
            title="Northstar Global Office reply",
            kind=EvidenceKind.INSTITUTION_REQUIREMENT,
            issuer="Northstar Global Office",
            excerpt=(
                "You may keep your August 24 arrival. We have held a remote orientation "
                "slot for August 24 at 5:00 PM. Please review and personally accept the "
                "late-arrival acknowledgement before we activate the alternate path."
            ),
        )
        state.sources.append(reply_source)
        state.events.append(
            TimelineEvent(
                id=event_id,
                event_type="external_reply",
                title="Alternate check-in path confirmed",
                detail=reply_source.excerpt,
                created_at=now_utc(),
                status="completed",
                source_id=reply_source.id,
            )
        )
        nodes = node_map(state)
        nodes["orientation"].label = "Remote orientation held"
        nodes["orientation"].deadline = "Aug 24 · 5:00 PM"
        nodes["orientation"].summary = "University confirmed an alternate remote orientation slot."
        nodes["orientation"].source_ids.append(reply_source.id)
        nodes["orientation"].status = NodeStatus.READY
        nodes["arrival"].status = NodeStatus.READY
        nodes["airport-pickup"].status = NodeStatus.READY
        nodes["housing"].status = NodeStatus.READY
        nodes["student-checkin"].status = NodeStatus.PENDING_APPROVAL
        nodes["student-checkin"].summary = "Priya must approve the late-arrival acknowledgement."
        nodes["student-checkin"].source_ids.append(reply_source.id)

        for action in state.actions:
            if action.id == "action-email-university":
                action.status = ActionStatus.VERIFIED
            elif action.id == "action-change-flight":
                action.status = ActionStatus.SUPERSEDED

        hold_slot = ActionProposal(
            id="action-hold-remote-slot",
            kind="reserve_free_slot",
            title="Hold the remote orientation slot",
            description="Preserve the no-cost August 24 remote slot while Priya reviews the form.",
            source_ids=[reply_source.id],
            related_node_ids=["orientation"],
        )
        hold_decision = self.policy.evaluate(hold_slot, state.policy)
        hold_slot.policy_outcome = hold_decision.outcome
        hold_slot.policy_rule = hold_decision.rule
        hold_slot.status = ActionStatus.EXECUTED

        acknowledgement = ActionProposal(
            id="action-acknowledge-late-arrival",
            kind="submit_acknowledgement",
            title="Accept the late-arrival acknowledgement",
            description=(
                "Confirm the institution's late-arrival terms so the alternate check-in path "
                "can activate. Bureaucracy OS cannot submit this for Priya."
            ),
            legal_submission=True,
            irreversible=True,
            source_ids=["src-onboarding", reply_source.id],
            related_node_ids=["student-checkin", "student-status"],
        )
        ack_decision = self.policy.evaluate(acknowledgement, state.policy)
        acknowledgement.policy_outcome = ack_decision.outcome
        acknowledgement.policy_rule = ack_decision.rule
        acknowledgement.status = ActionStatus.REQUIRES_APPROVAL
        state.actions.extend([hold_slot, acknowledgement])
        state.traces.extend(
            [
                AgentTrace(
                    step="verify",
                    agent="External response verifier",
                    detail="Institution reply supplied the missing alternate-path evidence.",
                ),
                AgentTrace(
                    step="act",
                    agent="Action executor",
                    detail="Held the free remote slot and preserved the original travel plan.",
                ),
                AgentTrace(
                    step="escalate",
                    agent="Deterministic policy gate",
                    detail=(
                        "Stopped at late-arrival acknowledgement: a consequential submission "
                        "requires Priya's explicit approval."
                    ),
                    status="blocked",
                ),
            ]
        )
        state.processed_event_ids.append(event_id)
        state.phase = "reply_received"
        state.version += 1
        state.metrics.conflicts = 1
        state.metrics.auto_resolved = 2
        state.metrics.decisions_needed = 1
        state.updated_at = now_utc()
        return await self.store.save(state)

    async def approve(self, action_id: str):
        state = await self.store.get()
        action = next((item for item in state.actions if item.id == action_id), None)
        if action is None:
            raise KeyError(action_id)
        if action.status != ActionStatus.REQUIRES_APPROVAL:
            return state
        action.status = ActionStatus.EXECUTED
        action.external_id = f"human-confirmation:{now_utc().isoformat()}"
        if action.id == "action-acknowledge-late-arrival":
            nodes = node_map(state)
            nodes["student-checkin"].status = NodeStatus.READY
            nodes["student-checkin"].summary = "Priya approved the alternate check-in path."
            state.metrics.conflicts = 0
            state.metrics.decisions_needed = 0
        state.events.append(
            TimelineEvent(
                id=f"approval-{action.id}",
                event_type="human_approval",
                title="Priya approved the consequential action",
                detail=action.title,
                created_at=now_utc(),
                status="completed",
            )
        )
        state.version += 1
        state.updated_at = now_utc()
        return await self.store.save(state)
