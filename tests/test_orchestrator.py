from app.agent import AdkImpactAnalyzer
from app.config import Settings
from app.domain import ActionStatus, NodeStatus
from app.gmail import GmailGateway
from app.graph import node_map
from app.orchestrator import ORIENTATION_CHANGE_ID, ScenarioOrchestrator
from app.store import MemoryScenarioStore


class FixtureAnalyzer:
    async def analyze(self, state, event_excerpt):
        return AdkImpactAnalyzer.fallback_assessment(), True


def build_orchestrator():
    settings = Settings(
        state_backend="memory",
        gmail_enabled=False,
        university_demo_email="international-office@northstar.edu",
    )
    store = MemoryScenarioStore()
    orchestrator = ScenarioOrchestrator(
        settings,
        store,
        FixtureAnalyzer(),
        GmailGateway(settings),
    )
    return store, orchestrator


def build_orchestrator_with_delivery_override():
    settings = Settings(
        state_backend="memory",
        gmail_enabled=False,
        university_demo_email="controlled-inbox@example.com",
    )
    store = MemoryScenarioStore()
    return ScenarioOrchestrator(
        settings,
        store,
        FixtureAnalyzer(),
        GmailGateway(settings),
    )


async def test_orientation_change_traces_five_impacts_and_blocks_spend():
    _, orchestrator = build_orchestrator()
    state = await orchestrator.process_orientation_change()
    nodes = node_map(state)

    assert state.phase == "inquiry_sent"
    assert state.metrics.affected == 5
    assert state.metrics.conflicts == 3
    assert nodes["orientation"].status == NodeStatus.CONFLICT

    inquiry = next(action for action in state.actions if action.id == "action-email-university")
    flight = next(action for action in state.actions if action.id == "action-change-flight")
    assert inquiry.status == ActionStatus.EXECUTED
    assert inquiry.external_id.startswith("controlled-outbox:")
    assert flight.status == ActionStatus.REQUIRES_APPROVAL
    assert flight.policy_rule == "financial_commitment_limit"


async def test_controlled_delivery_override_does_not_change_policy_recipient():
    orchestrator = build_orchestrator_with_delivery_override()
    state = await orchestrator.process_orientation_change()
    inquiry = next(action for action in state.actions if action.id == "action-email-university")

    assert inquiry.recipient == "international-office@northstar.edu"
    assert inquiry.policy_rule == "within_delegated_authority"


async def test_duplicate_event_is_idempotent():
    _, orchestrator = build_orchestrator()
    state = await orchestrator.process_orientation_change()
    action_count = len(state.actions)
    state = await orchestrator.process_orientation_change(ORIENTATION_CHANGE_ID)

    assert len(state.actions) == action_count
    assert state.metrics.duplicate_actions_prevented == 1
    assert state.events[-1].status == "duplicate"


async def test_reply_resolves_two_actions_and_leaves_one_human_decision():
    _, orchestrator = build_orchestrator()
    await orchestrator.process_orientation_change()
    state = await orchestrator.process_university_reply()
    nodes = node_map(state)

    assert state.phase == "reply_received"
    assert state.metrics.auto_resolved == 2
    assert state.metrics.decisions_needed == 1
    assert nodes["arrival"].status == NodeStatus.READY
    assert nodes["student-checkin"].status == NodeStatus.PENDING_APPROVAL

    acknowledgement = next(
        action for action in state.actions if action.id == "action-acknowledge-late-arrival"
    )
    assert acknowledgement.status == ActionStatus.REQUIRES_APPROVAL
    assert acknowledgement.policy_rule == "legal_submission_requires_human"


async def test_reply_after_custom_delivery_id_does_not_replay_original_change():
    _, orchestrator = build_orchestrator()
    await orchestrator.process_orientation_change("pubsub-message-918")
    state = await orchestrator.process_university_reply()

    assert len([action for action in state.actions if action.id == "action-email-university"]) == 1
    assert len([source for source in state.sources if source.id == "src-orientation-change"]) == 1


async def test_human_approval_clears_final_conflict():
    _, orchestrator = build_orchestrator()
    await orchestrator.process_orientation_change()
    await orchestrator.process_university_reply()
    state = await orchestrator.approve("action-acknowledge-late-arrival")

    assert state.metrics.conflicts == 0
    assert state.metrics.decisions_needed == 0
    assert node_map(state)["student-checkin"].status == NodeStatus.READY
