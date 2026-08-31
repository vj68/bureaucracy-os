from app.domain import ActionProposal, PolicyOutcome, UserPolicy
from app.policy import PolicyEngine


def action(**overrides) -> ActionProposal:
    data = {
        "id": "a1",
        "kind": "send_email",
        "title": "Ask university",
        "description": "Clarify a requirement",
        "recipient": "international-office@northstar.edu",
        "source_ids": ["src-1"],
    }
    data.update(overrides)
    return ActionProposal(**data)


def test_allows_evidence_backed_email_to_allowlisted_domain():
    decision = PolicyEngine().evaluate(action(), UserPolicy())
    assert decision.outcome == PolicyOutcome.ALLOW
    assert decision.rule == "within_delegated_authority"


def test_requires_approval_above_spend_limit():
    decision = PolicyEngine().evaluate(
        action(kind="purchase", cost_usd=185), UserPolicy(max_autonomous_spend_usd=100)
    )
    assert decision.outcome == PolicyOutcome.REQUIRE_APPROVAL
    assert decision.rule == "financial_commitment_limit"


def test_requires_human_for_consequential_submission():
    decision = PolicyEngine().evaluate(
        action(kind="submit_acknowledgement", legal_submission=True, irreversible=True),
        UserPolicy(),
    )
    assert decision.outcome == PolicyOutcome.REQUIRE_APPROVAL
    assert decision.rule == "legal_submission_requires_human"


def test_denies_email_to_unapproved_domain():
    decision = PolicyEngine().evaluate(
        action(recipient="sales@untrusted.example"), UserPolicy()
    )
    assert decision.outcome == PolicyOutcome.DENY
    assert decision.rule == "recipient_not_allowlisted"


def test_denies_consequential_action_without_evidence():
    decision = PolicyEngine().evaluate(action(source_ids=[]), UserPolicy())
    assert decision.outcome == PolicyOutcome.DENY
    assert decision.rule == "missing_evidence"

