from datetime import UTC, datetime

from app.domain import (
    DependencyEdge,
    EvidenceKind,
    NodeStatus,
    ObligationNode,
    Persona,
    ScenarioMetrics,
    ScenarioState,
    SourceEvidence,
)


def now_utc() -> datetime:
    return datetime.now(UTC)


def initial_state() -> ScenarioState:
    sources = [
        SourceEvidence(
            id="src-profile",
            title="Priya Sharma — move profile",
            kind=EvidenceKind.USER_FACT,
            issuer="Priya Sharma",
            excerpt="F-1 graduate student arriving in San Francisco on August 24, 2026.",
        ),
        SourceEvidence(
            id="src-admission",
            title="Northstar University admission letter",
            kind=EvidenceKind.INSTITUTION_REQUIREMENT,
            issuer="Northstar University",
            excerpt="The Master of Data Systems program begins September 1, 2026.",
            page="1",
        ),
        SourceEvidence(
            id="src-onboarding",
            title="International student onboarding guide",
            kind=EvidenceKind.INSTITUTION_REQUIREMENT,
            issuer="Northstar Global Office",
            excerpt=(
                "International students must complete document verification and check-in "
                "before program activation. Late-arrival acknowledgement requires the "
                "student's confirmation."
            ),
            page="3",
        ),
        SourceEvidence(
            id="src-flight",
            title="Flight itinerary AI 173",
            kind=EvidenceKind.USER_FACT,
            issuer="Air India (synthetic itinerary)",
            excerpt="Arrival at SFO: August 24, 2026 at 10:30 AM local time.",
            page="1",
        ),
        SourceEvidence(
            id="src-lease",
            title="Harbor House move-in confirmation",
            kind=EvidenceKind.USER_FACT,
            issuer="Harbor House (fictional)",
            excerpt="Move-in appointment: August 24, 2026 between 2:00 PM and 4:00 PM.",
            page="1",
        ),
        SourceEvidence(
            id="src-orientation",
            title="Original orientation invitation",
            kind=EvidenceKind.INSTITUTION_REQUIREMENT,
            issuer="Northstar Global Office",
            excerpt="Mandatory international student orientation: August 25, 2026 at 9:00 AM.",
        ),
    ]

    nodes = [
        ObligationNode(
            id="visa",
            label="Visa recorded",
            category="Identity",
            status=NodeStatus.COMPLETE,
            summary="Visa metadata is present in the synthetic packet.",
            source_ids=["src-profile"],
            x=80,
            y=95,
        ),
        ObligationNode(
            id="arrival",
            label="Arrive in SF",
            category="Travel",
            status=NodeStatus.READY,
            summary="AI 173 lands at SFO on August 24 at 10:30 AM.",
            source_ids=["src-flight"],
            deadline="Aug 24 · 10:30 AM",
            x=270,
            y=95,
        ),
        ObligationNode(
            id="airport-pickup",
            label="Airport pickup",
            category="Travel",
            status=NodeStatus.READY,
            summary="Pickup remains aligned to the booked arrival.",
            source_ids=["src-flight"],
            deadline="Aug 24 · 11:30 AM",
            x=465,
            y=35,
        ),
        ObligationNode(
            id="housing",
            label="Housing check-in",
            category="Housing",
            status=NodeStatus.READY,
            summary="Move-in is booked for August 24 from 2:00 to 4:00 PM.",
            source_ids=["src-lease"],
            deadline="Aug 24 · 2:00 PM",
            x=465,
            y=155,
        ),
        ObligationNode(
            id="orientation",
            label="Mandatory orientation",
            category="University",
            status=NodeStatus.READY,
            summary="Original orientation is scheduled after arrival.",
            source_ids=["src-orientation"],
            deadline="Aug 25 · 9:00 AM",
            x=270,
            y=255,
        ),
        ObligationNode(
            id="student-checkin",
            label="International check-in",
            category="University",
            status=NodeStatus.READY,
            summary="Document verification is required before program activation.",
            source_ids=["src-onboarding"],
            deadline="Before Sep 1",
            x=465,
            y=255,
        ),
        ObligationNode(
            id="student-status",
            label="Student status activated",
            category="University",
            status=NodeStatus.WATCH,
            summary="Activation follows successful international check-in.",
            source_ids=["src-onboarding"],
            x=660,
            y=255,
        ),
        ObligationNode(
            id="classes",
            label="Begin classes",
            category="University",
            status=NodeStatus.WATCH,
            summary="Program begins after student status activation.",
            source_ids=["src-admission"],
            deadline="Sep 1",
            x=850,
            y=255,
        ),
        ObligationNode(
            id="banking",
            label="Banking documents",
            category="Finance",
            status=NodeStatus.WATCH,
            summary="Enrollment evidence supports the student banking packet.",
            source_ids=["src-onboarding"],
            x=850,
            y=175,
        ),
        ObligationNode(
            id="employment",
            label="Campus employment",
            category="Employment",
            status=NodeStatus.WATCH,
            summary="Employment onboarding depends on active student status.",
            source_ids=["src-onboarding"],
            x=850,
            y=335,
        ),
        ObligationNode(
            id="insurance",
            label="Health coverage confirmed",
            category="Health",
            status=NodeStatus.COMPLETE,
            summary="Coverage confirmation is already recorded.",
            source_ids=["src-profile"],
            x=660,
            y=390,
        ),
        ObligationNode(
            id="local-id",
            label="Local ID preparation",
            category="Identity",
            status=NodeStatus.WATCH,
            summary="Address and active status are prerequisites for later preparation.",
            source_ids=["src-lease", "src-onboarding"],
            x=660,
            y=95,
        ),
    ]

    edges = [
        DependencyEdge(source="visa", target="arrival", relation="enables"),
        DependencyEdge(source="arrival", target="airport-pickup", relation="coordinates"),
        DependencyEdge(source="arrival", target="housing", relation="precedes"),
        DependencyEdge(source="arrival", target="orientation", relation="precedes"),
        DependencyEdge(source="orientation", target="student-checkin", relation="coordinates"),
        DependencyEdge(source="student-checkin", target="student-status", relation="activates"),
        DependencyEdge(source="student-status", target="classes", relation="enables"),
        DependencyEdge(source="student-status", target="banking", relation="supports"),
        DependencyEdge(source="student-status", target="employment", relation="enables"),
        DependencyEdge(source="housing", target="local-id", relation="provides address"),
    ]

    return ScenarioState(
        persona=Persona(
            name="Priya Sharma",
            summary="First-time international graduate student",
            route="Bengaluru → San Francisco",
            arrival="Aug 24, 2026 · 10:30 AM",
            program_start="Sep 1, 2026",
        ),
        sources=sources,
        nodes=nodes,
        edges=edges,
        metrics=ScenarioMetrics(obligations=len(nodes)),
        integrations={
            "gemini": {"status": "configured", "model": "gemini-3.7-flash"},
            "gmail": {"status": "not_connected"},
            "storage": {"backend": "memory"},
        },
        updated_at=now_utc(),
    )
