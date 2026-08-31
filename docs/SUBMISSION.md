# Devpost submission draft

## Project name

Bureaucracy OS

## Tagline

One changed requirement. Five affected plans. Two autonomous resolutions. One decision for you.

## Category

The Taskmaster

## Links

- Hosted project: https://bureaucracy-os-384819375911.us-central1.run.app
- Public repository: https://github.com/vj68/bureaucracy-os
- Architecture image: `docs/architecture.png`

## Elevator pitch

Major life transitions are not a list of independent tasks. A changed orientation date
can invalidate a flight, airport pickup, housing check-in, university activation,
banking, and employment. Bureaucracy OS models that hidden dependency system, watches
for changes, and carries out the safe administrative work while keeping the human in
control of money, legal submissions, and irreversible choices.

## Inspiration

Moving countries for university is a high-stakes coordination problem disguised as a
pile of emails and PDFs. The person is expected to discover every dependency, remember
which source established it, react when an institution changes a requirement, and know
which actions can safely be delegated. Existing assistants mostly summarize a document
or create another checklist. We wanted an agent that maintains the living system behind
the checklist and takes bounded action when that system changes.

## What it does

The demo follows Priya Sharma, a transparent synthetic first-time graduate student
moving from Bengaluru to San Francisco. Bureaucracy OS begins with 12 obligations
linked to six evidence sources and a user-authored constitution. When her university
moves mandatory orientation from August 25 to August 23—before her booked arrival—the
system:

1. receives the change asynchronously;
2. asks Gemini 3.7 Flash, through Google ADK, for a typed impact assessment;
3. validates the proposed node IDs and sources against the known dependency graph;
4. identifies five affected plans and three conflicts;
5. permits a reversible, zero-cost inquiry to an allowlisted university recipient;
6. refuses to change a $185 flight because Priya's autonomous-spend limit is $100;
7. consumes a university reply offering a free remote orientation slot;
8. preserves the original travel plan and holds the free slot; and
9. stops for Priya to accept the consequential late-arrival acknowledgement.

Repeating the original event proves idempotency: the agent records the duplicate but
does not send another email or mutate the graph again.

## How we built it

The application is a purpose-built FastAPI dashboard deployed on Cloud Run. External
changes enter through a Google Pub/Sub push subscription. Google ADK 2.x runs an
`LlmAgent` using Gemini 3.7 Flash on Vertex AI's global endpoint. The agent returns a
Pydantic `ImpactAssessment`; application code intersects its proposed nodes with the
known graph before any state change.

A deterministic policy engine owns authorization. It evaluates cost, reversibility,
legal-submission status, evidence presence, and recipient allowlists. Firestore stores
the complete scenario graph, evidence, actions, trace, and processed event IDs. Gmail
uses explicit Google OAuth consent; client credentials and the durable refresh token
are stored in Secret Manager. Cloud Build builds the locked Docker image, and Artifact
Registry holds it.

The key architectural decision is: **Gemini interprets; deterministic code
authorizes.** The model may explain consequences and propose the smallest useful next
step, but it cannot grant itself permission, approve money, submit a consequential
form, mutate unknown nodes, or bypass idempotency.

## Technologies used

- Gemini 3.7 Flash on Vertex AI
- Google Agent Development Kit 2.x
- Google Cloud Run
- Google Firestore
- Google Pub/Sub
- Google Secret Manager
- Gmail API and Google OAuth
- Google Cloud Build and Artifact Registry
- FastAPI, Pydantic, Python, JavaScript, SVG

## Other data sources

The public scenario uses only transparent synthetic records: a fictional admission
letter, international-student onboarding excerpt, flight itinerary, housing move-in
confirmation, original orientation invitation, changed orientation notice, and
university reply. No real student, university, immigration, or travel data is included.
The only real external data in the optional Gmail proof is the operator-authorized
message sent between controlled accounts.

## Challenges

The hardest problem was not calling a model; it was defining the boundary between
interpretation and authority. A plausible model response is not sufficient evidence
that an action is permitted. We therefore gave the model a narrow typed output,
validated every proposed graph node, kept policy in deterministic code, and recorded
both the model trace and policy result.

Asynchronous delivery created a second challenge. Pub/Sub is at-least-once, so a
retry cannot become a second real-world action. We persist delivery IDs and add a
semantic guard for the fixed orientation change. A browser rehearsal caught an edge
case where a custom Pub/Sub ID followed by the demo reply could replay the change; a
regression test now protects that boundary.

The newest qualifying model is globally served, while our compute and database remain
regional. Separating the Vertex AI model location (`global`) from Cloud Run and
Firestore (`us-central1`) fixed that cleanly.

## Accomplishments

- A complete non-chat workflow that perceives, reasons, verifies, acts, observes, and
  escalates.
- Live Gemini 3.7 Flash inference through Google ADK, visible in the audit trace.
- Real Pub/Sub → Cloud Run → ADK → Vertex AI → Firestore execution.
- A policy boundary judges can see, test, and deliberately cross.
- Evidence provenance on every consequential claim and action.
- An 18-test suite covering graph validity, policy, API behavior, Pub/Sub decoding,
  OAuth-state security, complete orchestration, approval, and idempotency.
- A deployed, scale-to-zero public demo and reproducible repository.

## What we learned

Agent reliability comes from the system around the model. Structured output narrows
the interface; graph validation constrains interpretation; deterministic policy owns
authority; external IDs make effects auditable; and idempotency makes background
execution safe to retry. The most useful agent behavior was often not the most
dramatic action—it was asking the cheapest reversible question before disturbing an
expensive travel plan.

We also learned that a useful human-in-the-loop is not a generic confirmation dialog.
The system should resolve everything within delegated authority, present the evidence
and exact policy boundary, and ask the human only for the irreducible decision.

## What's next

A production version would support authenticated per-user workspaces, document upload
and extraction, durable Gmail reply watches, encrypted tenant-isolated credentials,
organization-specific retention, adversarial prompt-injection evaluation, and policy
simulation before enabling a new action class. The same dependency-and-authority model
can extend from student transitions to relocation, eldercare, benefits, licensing,
and employee onboarding.

---

# Four-minute demo script

Target length: **3:35–3:50**, leaving margin below the approximately four-minute limit.
Record in one continuous take at 1440×900 or higher. Keep the browser URL visible when
showing Cloud Run.

## 0:00–0:25 — Hook and problem

**Screen:** Initial Bureaucracy OS dashboard, top of page.

**Narration:**

> One university email changed one date, but it affected five plans. Bureaucracy OS is
> a policy-bound administrative agent for major life transitions. This is Priya, a
> fictional international student moving from Bengaluru to San Francisco. Her move is
> not a checklist—it is a dependency system.

Point to the 12 obligations, evidence graph, and policy-engine indicator.

## 0:25–0:55 — State, evidence, and authority

**Screen:** Scroll just enough to show the graph and constitution.

**Narration:**

> Every node is linked to source evidence: her synthetic flight, housing, admission,
> and onboarding documents. Priya also defines the agent's authority: never spend more
> than $100 without asking, never submit a consequential form, and cite evidence for
> every consequential claim. These are executable rules, not prompt suggestions.

## 0:55–1:40 — Live changed requirement

**Screen:** Return to the controls. Click **Deliver changed email**. Do not edit out the
live reasoning wait.

**Narration while waiting:**

> The changed message arrives asynchronously. Cloud Run invokes a Google ADK agent,
> which calls Gemini 3.7 Flash on Vertex AI for a typed impact assessment. Deterministic
> code then verifies its proposed node IDs against the graph and evidence.

When complete, point to five affected plans, three conflicts, and the live ADK trace.

> Gemini found the causal chain: orientation is now before the booked arrival, which
> affects travel, pickup, housing, and international check-in.

## 1:40–2:10 — Show action, not chat

**Screen:** Scroll to **Actions & authority**.

**Narration:**

> The agent does not stop at an explanation. It executes the safe, zero-cost inquiry to
> the allowlisted university office. But moving the flight costs $185, above Priya's
> $100 limit, so deterministic policy blocks it for approval. The model cannot override
> this result.

If Gmail is connected, briefly show the controlled account's Sent message in a second
tab, then return immediately.

## 2:10–2:45 — Observe and resolve

**Screen:** Click **Deliver university reply**, then scroll to the actions.

**Narration:**

> The external reply supplies the missing evidence: Priya may keep her flight and use a
> free remote-orientation slot. Bureaucracy OS verifies that response, preserves her
> travel plan, and holds the free slot. Two conflicts are resolved autonomously.

Point to the verified inquiry, superseded flight change, executed free hold, and cited
university reply.

## 2:45–3:10 — Meaningful human control

**Screen:** Point to the late-arrival acknowledgement, then click **Review & approve as
Priya**.

**Narration:**

> One decision remains. Accepting the institution's acknowledgement is consequential,
> so the agent stops. Priya sees the evidence and the exact policy rule, then approves
> it herself. Human-in-the-loop here means everything safe was handled before asking
> for the one decision only she should make.

## 3:10–3:28 — Retry safety

**Screen:** Click **Run duplicate-event check**.

**Narration:**

> Background systems retry, so idempotency is part of the product. Delivering the same
> event again is recorded and ignored—no second email and no repeated mutation.

## 3:28–3:48 — Google Cloud proof and close

**Screen:** Switch to Google Cloud Console. Show the Cloud Run service URL/revision,
then Pub/Sub subscription or a log line with `gemini-3.7-flash`. End on
`docs/architecture.png` or the live dashboard.

**Narration:**

> This live service is running on Google Cloud Run. Pub/Sub delivers events, Firestore
> persists state, Secret Manager protects OAuth, and Gemini 3.7 Flash is orchestrated
> by Google ADK. Bureaucracy OS turns administrative chaos into bounded action: one
> change handled, without taking the human out of control.

## Recording checklist

- Reset the scenario immediately before recording.
- Pre-open the live app, Cloud Run service page, Pub/Sub subscription, and controlled
  Gmail Sent folder if used.
- Use a clean browser profile/window with no personal bookmarks or notifications.
- Confirm the live trace says `gemini-3.7-flash`, not `validated fixture fallback`.
- Keep the `.run.app` URL visible at least once.
- Do not expose OAuth secrets, tokens, billing IDs, personal inbox content, or Cloud
  Console notifications.
- Export at 1080p, upload publicly or unlisted as Devpost permits, and verify playback.
