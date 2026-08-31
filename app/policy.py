from dataclasses import dataclass

from app.domain import ActionProposal, PolicyOutcome, UserPolicy


@dataclass(frozen=True)
class PolicyDecision:
    outcome: PolicyOutcome
    rule: str
    reason: str


class PolicyEngine:
    """Deterministic authority boundary. The model never overrides these rules."""

    def evaluate(self, action: ActionProposal, policy: UserPolicy) -> PolicyDecision:
        if action.cost_usd > policy.max_autonomous_spend_usd:
            return PolicyDecision(
                PolicyOutcome.REQUIRE_APPROVAL,
                "financial_commitment_limit",
                f"${action.cost_usd:.0f} exceeds the ${policy.max_autonomous_spend_usd:.0f} limit.",
            )

        if action.legal_submission and policy.require_approval_for_legal_submission:
            return PolicyDecision(
                PolicyOutcome.REQUIRE_APPROVAL,
                "legal_submission_requires_human",
                "The action submits a consequential acknowledgement on the user's behalf.",
            )

        if action.irreversible and policy.require_approval_for_irreversible_action:
            return PolicyDecision(
                PolicyOutcome.REQUIRE_APPROVAL,
                "irreversible_action_requires_human",
                "The action cannot be safely reversed.",
            )

        if policy.require_source_for_consequential_claim and not action.source_ids:
            return PolicyDecision(
                PolicyOutcome.DENY,
                "missing_evidence",
                "Consequential actions require at least one evidence source.",
            )

        if action.kind == "send_email":
            domain = action.recipient.rsplit("@", 1)[-1].lower() if action.recipient else ""
            if domain not in {item.lower() for item in policy.allow_email_to_domains}:
                return PolicyDecision(
                    PolicyOutcome.DENY,
                    "recipient_not_allowlisted",
                    f"The recipient domain {domain or '(missing)'} is not allowlisted.",
                )

        return PolicyDecision(
            PolicyOutcome.ALLOW,
            "within_delegated_authority",
            "The action is reversible, evidence-backed, and within the user's authority limits.",
        )

