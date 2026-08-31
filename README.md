# Bureaucracy OS

> One changed requirement. Five affected plans. Two autonomous resolutions. One decision for you.

[Live demo](https://bureaucracy-os-384819375911.us-central1.run.app) · [API health](https://bureaucracy-os-384819375911.us-central1.run.app/api/health)

Bureaucracy OS is a policy-bound administrative agent for people navigating a major
life transition. The Taskmaster demo follows Priya, a fictional first-time Indian
graduate student moving from Bengaluru to San Francisco. It turns her onboarding
packet into an evidence-linked dependency graph, reacts to a changed university
requirement, performs safe administrative work, and stops exactly where her consent
is required.

This is not a chatbot and it is not a generic to-do list. It is a living model of
obligations, evidence, dependencies, authority, and execution.

Built for the **Google All Things Agentic Hackathon — The Taskmaster** category.

![Bureaucracy OS showing five plans affected by one changed university requirement](docs/dashboard-impact.png)

## The 90-second demo

1. Start with 12 obligations mapped to six synthetic sources: travel, housing,
   admission, student onboarding, identity, and orientation.
2. Deliver an updated university email. Orientation moves from August 25 to August
   23—one day before Priya's booked arrival.
3. Gemini 3.7 Flash, orchestrated through Google ADK, explains the smallest affected
   subgraph. Deterministic code verifies its node IDs and evidence.
4. The policy engine sends the permitted zero-cost inquiry, but blocks a proposed
   $185 flight change because Priya's autonomous-spend limit is $100.
5. Deliver the university's reply. The agent verifies an alternate remote slot,
   preserves Priya's flight, and holds the free slot.
6. The late-arrival acknowledgement is consequential, so the agent stops for Priya's
   approval. Duplicate delivery proves that no email or mutation runs twice.

The public demo is intentionally resettable. All people, institutions, addresses,
documents, and itinerary details in it are synthetic.

## Why this is agentic

Bureaucracy OS does more than generate a response:

- **Perceives:** accepts an asynchronous institutional change over HTTP or Pub/Sub.
- **Reasons:** uses Gemini through ADK to produce a typed impact assessment.
- **Verifies:** intersects model-proposed impacts with the known graph and cited sources.
- **Decides:** applies deterministic user-authored policy to each proposed action.
- **Acts:** executes reversible, allowlisted work such as an authorized Gmail inquiry.
- **Observes:** consumes the external response and updates the persistent graph.
- **Escalates:** leaves spend, legal submissions, and irreversible steps to the human.
- **Remembers:** persists scenario state and idempotency keys in Firestore.

## Architecture

![Bureaucracy OS Google Cloud architecture](docs/architecture.png)

```mermaid
flowchart LR
    A[Institution change] -->|Pub/Sub push| B[Cloud Run / FastAPI]
    B --> C[Google ADK agent]
    C -->|structured assessment| D[Gemini 3.7 Flash<br/>Vertex AI global endpoint]
    C --> E[Graph validator]
    E --> F[Deterministic policy gate]
    F -->|allow| G[Gmail API / action executor]
    F -->|require approval| H[Human approval UI]
    G --> I[External response]
    H --> J[Updated life state]
    I --> J
    J <-->|state + idempotency| K[(Firestore)]
```

The separation is intentional: **Gemini interprets; deterministic code authorizes.**
The language model never owns a purchase, legal submission, graph mutation, or
idempotency decision.

## Authority model

| Proposed action | Evidence required | Deterministic decision | Demo outcome |
|---|---|---|---|
| Ask the university for an alternate path | Flight, changed notice, onboarding guide | Allowed: reversible, $0, allowlisted recipient | Executed |
| Move the flight to August 22 for $185 | Flight and changed notice | Approval required: exceeds $100 limit | Stopped |
| Hold a free remote-orientation slot | Verified university reply | Allowed: reversible, no cost | Executed |
| Accept late-arrival acknowledgement | Onboarding rule and university reply | Approval required: consequential submission | Stopped for Priya |

Every action records its evidence IDs, related graph nodes, policy rule, status, and
external execution ID. Retries are keyed by external event ID, with a second semantic
guard for the same orientation change.

## Google technology

- **Gemini 3.7 Flash on Vertex AI:** structured consequence analysis using the global
  model endpoint; Gemini 3.5 or newer is required by the event.
- **Google Agent Development Kit 2.x:** agent definition, typed output schema, runner,
  session, and execution trace.
- **Cloud Run:** public, scale-to-zero FastAPI application in `us-central1`.
- **Firestore:** persistent scenario graph, audit trace, actions, and idempotency keys.
- **Pub/Sub:** asynchronous external-event delivery into the Cloud Run push endpoint.
- **Gmail API:** consented, allowlisted outbound inquiry with `gmail.send` and read-only
  metadata scopes. The app remains functional in a clearly labeled controlled-outbox
  mode when Gmail is not connected.
- **Cloud Build + Artifact Registry:** reproducible container build and deployment.

The model endpoint is global because Gemini 3.7 Flash is globally served; compute and
persistent state remain in `us-central1`.

## Run locally

Prerequisites:

- Python 3.11–3.13
- [`uv`](https://docs.astral.sh/uv/)
- Google Cloud Application Default Credentials with Vertex AI access

```bash
cp .env.example .env
uv sync
gcloud auth application-default login
uv run uvicorn app.main:app --reload --port 8080
```

Open <http://localhost:8080>. The default state backend is memory. Change
`STATE_BACKEND=firestore` to exercise the real database.

Run the quality gate:

```bash
uv run ruff check .
uv run pytest -q
```

The suite covers policy decisions, graph integrity, model-output validation fallback,
the complete scenario, human approval, Pub/Sub decoding, API behavior, and duplicate
delivery. A Vertex outage does not silently grant authority: the system uses a narrow,
validated fixture for demo continuity and labels the trace accordingly.

## Configuration

Copy `.env.example` and set only what you need:

| Variable | Default | Purpose |
|---|---|---|
| `GOOGLE_CLOUD_PROJECT` | `bureaucracy-os` | Vertex AI and Firestore project |
| `GOOGLE_CLOUD_LOCATION` | `global` | Gemini 3.7 Flash endpoint |
| `GEMINI_MODEL` | `gemini-3.7-flash` | Qualifying reasoning model |
| `STATE_BACKEND` | `memory` | `memory` or `firestore` |
| `PUBSUB_ENABLED` | `false` | Marks asynchronous delivery enabled |
| `GMAIL_ENABLED` | `false` | Enables real Gmail execution |
| `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET` | unset | Web OAuth client |
| `GMAIL_REDIRECT_URI` | local callback | OAuth callback URL |
| `UNIVERSITY_DEMO_EMAIL` | unset | Controlled real-email destination |

Never commit OAuth secrets or refresh tokens. The repository ignores `.env`, client
credential files, and Gmail token files.

## HTTP surface

| Method | Path | Role |
|---|---|---|
| `GET` | `/api/state` | Read the full evidence, graph, trace, and action state |
| `POST` | `/api/reset` | Reset the public synthetic scenario |
| `POST` | `/api/events/orientation-change` | Deliver the changed institution message |
| `POST` | `/api/events/university-reply` | Deliver the verified external reply |
| `POST` | `/api/actions/{id}/approve` | Record the human's explicit approval |
| `POST` | `/api/pubsub/events` | Receive a Google Pub/Sub push envelope |
| `GET` | `/api/integrations/gmail` | Inspect consented Gmail connection state |
| `GET` | `/auth/gmail/start` | Begin Google OAuth |
| `GET` | `/api/health` | Deployment and model metadata |

Interactive OpenAPI documentation is available at `/docs`.

## Cloud deployment

The checked-in `Dockerfile` runs the locked production environment without installing
development dependencies at container startup.

```bash
gcloud run deploy bureaucracy-os \
  --source . \
  --project bureaucracy-os \
  --region us-central1 \
  --service-account bureaucracy-os-runner@bureaucracy-os.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --set-env-vars='ENVIRONMENT=production,GOOGLE_CLOUD_PROJECT=bureaucracy-os,GOOGLE_CLOUD_LOCATION=global,GOOGLE_GENAI_USE_VERTEXAI=true,GEMINI_MODEL=gemini-3.7-flash,STATE_BACKEND=firestore,PUBSUB_ENABLED=true,PUBSUB_TOPIC=bureaucracy-events'
```

The runtime identity receives only the roles it needs for Vertex AI, Firestore,
Pub/Sub, and logging. OAuth secrets should be supplied through Secret Manager in any
non-demo deployment.

## Scope and safety

Bureaucracy OS coordinates administrative work; it does not provide legal or
immigration advice. The product deliberately distinguishes user facts, institution
requirements, official facts, inferences, and unknowns. A production version would
also add authenticated user isolation, encrypted per-user secrets, source-file malware
scanning, organization-specific retention rules, and formal policy/evaluation suites
before supporting real student records.

## Repository map

```text
app/agent.py         ADK agent and typed Gemini output
app/orchestrator.py  Observe → reason → verify → authorize → act loop
app/policy.py        Deterministic authority boundary
app/graph.py         Dependency-graph validation
app/store.py         Memory and Firestore persistence
app/gmail.py         Google OAuth and Gmail execution adapter
app/pubsub.py        Pub/Sub push-envelope validation
app/static/          Purpose-built Taskmaster dashboard
tests/               Unit, integration, idempotency, and API tests
```

## License

MIT. See [`LICENSE`](LICENSE).
