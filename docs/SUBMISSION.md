# Devpost submission draft

## Project name

Bureaucracy OS

## Tagline

Life, without the paperwork maze.

## Category

The Taskmaster

## Links

- Hosted project: https://bureaucracy-os-384819375911.us-central1.run.app
- Public repository: https://github.com/vj68/bureaucracy-os
- Architecture image: `docs/architecture.png`

## Elevator pitch

Life's unavoidable processes are fragmented across forms, documents, offices, people,
payments, appointments, travel, and rules that keep changing. Bureaucracy OS is the
personal operations layer that turns an outcome—move countries, buy a home, get a
passport, help a family member—into an evidence-backed journey. It coordinates the
work, watches relevant changes, acts within the user's predeclared authority, and asks
the human only for decisions or physical steps that genuinely cannot be delegated.

## Inspiration

Today, even a routine life process begins with a web search, several contradictory
pages, a spreadsheet or checklist, messages to friends, and uncertainty about what
applies to this particular person. A complex process such as buying a home in India
also involves lawyers, lenders, registration, payments, site visits, negotiations,
travel, and deadlines. The information problem is only the beginning; the harder
problem is coordinated completion.

We wanted to build for the AI era, not add another chat box to the old world. The user
should be able to name an outcome and receive a living plan that knows why each step
exists, which source supports it, what depends on it, who must act, what can be safely
delegated, and what changed since yesterday. The person remains the principal. Agents
are capable operators, never unaccountable decision makers.

## What it does

The product opens as a catalogue of real-life journeys: international relocation,
home buying, passports, driving licences, child identity documents, and visas. Each
uses the same platform primitives—journey graphs, an evidence vault, coordination,
proactive monitors, a user constitution, bounded actions, human checkpoints, and an
inspectable audit trail. Preview journeys are honestly labeled. The international-move
journey is implemented end to end for this hackathon.

The live demo follows Priya Sharma, a transparent synthetic graduate student moving
from Bengaluru to San Francisco. Bureaucracy OS has already prepared a stable plan of
12 obligations linked by 10 causal dependencies to six evidence sources. Her
constitution permits free, reversible coordination with a known university office,
limits autonomous spending to $100, requires evidence for consequential claims, and
reserves consequential submissions for Priya.

Then an official university message moves mandatory orientation from August 25 to
August 23—before her booked arrival. The system:

1. receives the external change and starts an inspectable agent run;
2. asks Gemini 3.7 Flash, through Google ADK, for a typed impact assessment;
3. validates every proposed node and source against the known dependency graph;
4. identifies five affected plans and three conflicts;
5. sends a reversible, zero-cost inquiry to the allowlisted university recipient;
6. refuses to change a $185 flight because it exceeds Priya's $100 authority limit;
7. consumes an external reply offering a free remote-orientation path;
8. preserves the original travel plan and holds the free slot;
9. stops for Priya to personally accept the consequential acknowledgement; and
10. records her decision and clears the final conflict.

Replaying the original event proves semantic idempotency: it is recorded and ignored,
with no second email and no repeated graph mutation.

## How we built it

The product is a FastAPI and JavaScript application deployed on Google Cloud Run.
External changes can enter through a Google Pub/Sub push subscription. Google ADK 2.x
runs an `LlmAgent` backed by Gemini 3.7 Flash on Vertex AI's global endpoint. The model
returns a typed Pydantic `ImpactAssessment`; application code intersects the proposed
nodes with the known graph and validates the evidence before state may change.

A deterministic policy engine owns authorization. It evaluates cost, reversibility,
submission risk, evidence presence, and recipient allowlists. Gemini can interpret and
propose, but it cannot grant itself permission. Firestore stores the graph, sources,
actions, traces, approval, and processed event IDs. The Gmail adapter supports explicit
OAuth consent, signed OAuth state, narrow scopes, an allowlisted logical recipient,
and durable refresh-token storage in Secret Manager. When Gmail is not connected, the
public demo clearly uses a controlled outbox so the full state machine remains safe and
reproducible.

The core architectural principle is: **Gemini interprets; deterministic code
authorizes.** Language-model judgment is useful for understanding a changed real-world
message. It is not acceptable as an invisible permission system for money, legal
declarations, irreversible actions, unknown graph mutation, or retries.

## Technologies used

- Gemini 3.7 Flash on Vertex AI
- Google Agent Development Kit 2.x
- Google Cloud Run
- Google Firestore
- Google Pub/Sub
- Google Secret Manager
- Gmail API and Google OAuth
- Google Cloud Build and Artifact Registry
- FastAPI, Pydantic, Python, JavaScript, CSS, and SVG

## Other data sources

The public scenario uses transparent synthetic records: a fictional admission letter,
international-student onboarding excerpt, flight itinerary, housing move-in
confirmation, orientation invitation, changed orientation notice, and university
reply. No real student, university, immigration, or travel data is included. The
optional Gmail proof sends only between accounts controlled by the operator.

## Challenges

The hardest problem was the boundary between interpretation and authority. A model can
plausibly explain why a flight should change; that does not mean it may spend money.
We therefore narrowed model output to a typed assessment, verified every proposed
graph node, kept policy in deterministic code, and exposed both reasoning and policy
results in the interface.

The second challenge was product communication. A technically complete scenario can
still look like a bespoke student tool. We rebuilt the experience around a generic
catalogue and reusable life-journey primitives, with the student move presented as one
deep proof rather than the whole product. This also forced honest scope: working paths
are live; future journeys are labeled previews.

Finally, Pub/Sub is at-least-once, so retry safety is a product requirement. We persist
delivery IDs and add a semantic guard for the same real-world change. The live demo
lets judges replay the event and see the duplicate prevented.

## Accomplishments

- A coherent platform for many bureaucratic outcomes, not a one-scenario dashboard.
- A complete non-chat workflow that perceives, reasons, verifies, acts, observes,
  escalates, and remembers.
- Live Gemini 3.7 Flash inference through Google ADK, visible in the agent trace.
- Pub/Sub → Cloud Run → ADK → Vertex AI → Firestore infrastructure.
- A constitution and deterministic policy boundary judges can inspect and test.
- Meaningful human control: every safe step is finished before the user is asked for
  the one irreducible decision.
- Evidence provenance on every consequential claim and action.
- Semantic idempotency demonstrated through the product itself.
- A responsive, accessible web experience with an outcome catalogue, journey setup,
  dependency graph, evidence vault, decisions, activity, and constitution.
- Nineteen automated tests covering graph integrity, policy, model-output validation,
  Pub/Sub decoding, OAuth-state security, the complete scenario, approval, and retry
  behavior.

## What we learned

Agent reliability comes from the system around the model. Structured output narrows
the interface; graph validation constrains interpretation; deterministic policy owns
authority; external IDs make effects auditable; and idempotency makes background
execution safe to retry.

We also learned that human-in-the-loop should not mean “ask before everything.” Good
agents complete the reversible work already authorized, preserve options, explain the
trade-offs, and ask only for a decision the human should actually own. Often the most
valuable move is the least dramatic one: ask the right official question before
disturbing an expensive travel plan.

## What's next

Next we would add authenticated tenant-isolated workspaces, document upload and
extraction, calendar/travel/transport connectors, durable Gmail watches, official
source monitors, encrypted per-user credentials, and policy simulation before a user
enables a new action class. Journey modules would then expand into home buying,
licensing, identity, eldercare, benefits, and employee onboarding—always coordinating
rather than pretending to replace the qualified professionals or public officials a
process genuinely requires.

---

# Four-minute demo script

Target: **3:35–3:50**. Record at 1440×900 or higher. Keep the Cloud Run URL visible.

## 0:00–0:35 — The product, not the scenario

**Screen:** Home, then journey catalogue.

> Bureaucracy OS is a personal operations layer for life's unavoidable processes.
> You choose an outcome; it builds the applicable journey, organizes the evidence,
> coordinates documents, people, appointments, visits and time, watches what changes,
> and completes only the work you already authorized. This catalogue is the product.
> The international move is our end-to-end proof; the others are honest previews.

Open **International move**.

## 0:35–1:05 — Stable state and prior authority

**Screen:** Journey overview; briefly open the dependency graph or constitution.

> Priya is moving from Bengaluru to San Francisco. Her current plan is fully satisfied:
> 12 obligations, 10 causal links, six evidence sources, and four monitored signals.
> Her constitution already says: cite evidence, contact only known official recipients,
> spend no more than $100 autonomously, and never submit a consequential declaration.
> The agents are quiet because nothing needs them.

## 1:05–1:50 — Live disruption and agent run

**Screen:** Overview. Click **Check for updates** in the connected Northstar inbox.
Keep the live wait.

> The connected source found an official message moving mandatory orientation before
> Priya arrives. Cloud Run
> invokes a Google ADK agent using Gemini 3.7 Flash on Vertex AI. Gemini proposes the
> affected subgraph; deterministic code validates every node and evidence source before
> the graph changes.

Point to five affected plans, three conflicts, and the trace.

> The safe, zero-cost inquiry ran automatically. A $185 flight change did not: it
> exceeds Priya's $100 rule. The model cannot override that policy result.

## 1:50–2:30 — Observe, adapt, and preserve options

**Screen:** Click **Check for reply**.

> The external reply supplies new evidence: Priya may keep her flight and use a free
> remote slot. The agents verify the reply, hold the slot, preserve her travel plan,
> and supersede the costly flight option. Everything within delegated authority is now
> complete.

## 2:30–3:05 — The irreducible human decision

**Screen:** Click **Review Priya's decision**.

> One consequential acknowledgement remains. The system shows exactly why it stopped,
> the governing constitution rule, and both source excerpts. Priya is not asked to redo
> the analysis; she is asked only for the choice that belongs to her.

Click **Approve as Priya**, then return to the journey.

## 3:05–3:25 — Retry safety and auditability

**Screen:** Click **View activity**, then **Replay source event** in the audit-integrity
panel.

> Background systems retry. This replay is recorded and ignored: no second email and
> no duplicate graph mutation. Every step preserves the event, model interpretation,
> validation, policy result, external action, evidence, and human decision.

## 3:25–3:50 — Google Cloud proof and close

**Screen:** Cloud Console Cloud Run revision and Pub/Sub or Firestore, then architecture.

> This public app runs on Cloud Run. Pub/Sub delivers changes, Firestore persists the
> living journey, Secret Manager protects OAuth material, and Gemini 3.7 Flash is
> orchestrated by Google ADK. Bureaucracy OS gives control back to people: agents do
> everything safely delegable, and humans do only what must remain human.
