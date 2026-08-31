const stateUrl = "/api/state";

let state = null;
let route = window.location.hash.replace("#", "") || "home";
let journeyTab = "overview";
let selectedPreview = "home-india";
let selectedDocument = null;
let busy = false;
let setupStep = 0;
let toastTimer = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const routeLabels = {
  home: "Home",
  journeys: "Journey catalogue",
  journey: "International move",
  decisions: "Decisions",
  documents: "Documents",
  activity: "Activity & audit",
  constitution: "My constitution",
  preview: "Journey preview",
};

const catalogue = [
  {
    id: "international-move",
    category: "Move & study",
    title: "International move",
    subtitle: "University onboarding",
    description: "Coordinate travel, housing, institutional onboarding, documents, and the dependencies between them.",
    icon: "↗",
    color: "#dcebe4",
    status: "active",
    meta: ["12 obligations", "6 evidence sources"],
  },
  {
    id: "home-india",
    category: "Home & property",
    title: "Buy a home in India",
    subtitle: "Administrative completion",
    description: "Bring documents, professional reviews, lender conditions, registration, payments, and visits into one controlled journey.",
    icon: "⌂",
    color: "#eee5d2",
    accent: "#8d7042",
    status: "preview",
    meta: ["Multi-party", "Expert checkpoints"],
    stages: [
      ["Prepare", "Budget, identity, financing constraints, and authority rules."],
      ["Verify", "Property evidence, seller obligations, and professional review."],
      ["Transact", "Agreements, approved payments, taxes, and registration visits."],
      ["Complete", "Possession evidence, utility transfers, and final records."],
    ],
    scope: "Bureaucracy OS would coordinate the unavoidable buying process. It would not recommend a property, certify legal title, or replace a lawyer, lender, or technical inspector.",
  },
  {
    id: "passport",
    category: "Identity & travel",
    title: "Get a passport",
    subtitle: "Application coordination",
    description: "Personalize the document path, prepare the visit, coordinate family calendars and travel, and monitor completion.",
    icon: "◎",
    color: "#dce8ee",
    accent: "#426a80",
    status: "preview",
    meta: ["Family assisted", "Visit planning"],
    stages: [
      ["Understand", "Determine the applicable journey from the user's current facts."],
      ["Prepare", "Collect evidence, reconcile discrepancies, and review declarations."],
      ["Attend", "Coordinate the required appointment, documents, and transport."],
      ["Track", "Preserve acknowledgement evidence and monitor the official status."],
    ],
    scope: "The platform would organize and coordinate the official process while keeping identity confirmation, declarations, signatures, and required physical presence with the applicant.",
  },
  {
    id: "driving-licence",
    category: "Mobility",
    title: "Get a driving licence",
    subtitle: "Bengaluru journey",
    description: "Organize prerequisites, official appointments, preparation, office visits, receipts, and the path between stages.",
    icon: "◉",
    color: "#e7e3ef",
    accent: "#655582",
    status: "preview",
    meta: ["Stage based", "Appointment aware"],
    stages: [
      ["Qualify", "Establish the applicable vehicle category and prerequisites."],
      ["Prepare", "Organize official evidence, fees, learning, and appointment options."],
      ["Demonstrate", "Coordinate the unavoidable identity, test, and visit steps."],
      ["Receive", "Track evidence of completion and resolve delays or changes."],
    ],
    scope: "Bureaucracy OS would not teach driving, guarantee approval, or act as a broker. It would remove the coordination and information maze around the official journey.",
  },
  {
    id: "family-identity",
    category: "Family",
    title: "Child identity documents",
    subtitle: "Age-aware coordination",
    description: "Use current official guidance to organize guardian evidence, required visits, family schedules, and completion tracking.",
    icon: "✦",
    color: "#f2dfdd",
    accent: "#995e58",
    status: "preview",
    meta: ["Guardian aware", "Evidence first"],
    stages: [
      ["Personalize", "Build the age, relationship, and jurisdiction-specific path."],
      ["Collect", "Request only the guardian and child evidence actually required."],
      ["Coordinate", "Arrange the service visit around the family's constraints."],
      ["Monitor", "Record acknowledgement and proactively watch for completion."],
    ],
    scope: "The platform would follow current authoritative instructions and clearly distinguish an official requirement from an inference or unverified community advice.",
  },
  {
    id: "visa-process",
    category: "Identity & travel",
    title: "Complete a visa process",
    subtitle: "Evidence and appointment journey",
    description: "Prepare information for review, coordinate appointments and travel, track official changes, and surface consequential declarations.",
    icon: "◇",
    color: "#e3eadb",
    accent: "#687e52",
    status: "preview",
    meta: ["High caution", "Human declarations"],
    stages: [
      ["Map", "Translate the selected official process into a personal dependency graph."],
      ["Review", "Prepare information, expose contradictions, and request expert help."],
      ["Attend", "Coordinate appointments, interview preparation, and travel."],
      ["Adapt", "Monitor official messages and rebuild the plan when conditions change."],
    ],
    scope: "The platform would never guarantee an outcome or replace official guidance or qualified legal advice. Personal declarations and consequential submissions remain human-controlled.",
  },
];

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[character]);
}

const documentProfiles = {
  "src-profile": { name: "Priya_move_profile.pdf", type: "Profile", pages: 2, size: "184 KB", date: "Aug 02", origin: "Added by Priya", mark: "PS" },
  "src-admission": { name: "Northstar_admission_letter.pdf", type: "Admission", pages: 3, size: "426 KB", date: "Jul 18", origin: "University portal", mark: "NU" },
  "src-onboarding": { name: "International_onboarding_guide.pdf", type: "Official guide", pages: 12, size: "1.8 MB", date: "Jul 21", origin: "University portal", mark: "GO" },
  "src-flight": { name: "Air_India_AI173_itinerary.pdf", type: "Travel", pages: 2, size: "238 KB", date: "Aug 04", origin: "Gmail import", mark: "AI" },
  "src-lease": { name: "Harbor_House_move-in.pdf", type: "Housing", pages: 4, size: "692 KB", date: "Aug 06", origin: "Gmail import", mark: "HH" },
  "src-orientation": { name: "Orientation_invitation.eml", type: "Official email", pages: 1, size: "42 KB", date: "Aug 08", origin: "Northstar inbox", mark: "GO" },
};

function documentProfile(source, index) {
  return documentProfiles[source.id] || {
    name: `${source.title.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "")}.${source.kind.includes("requirement") ? "eml" : "pdf"}`,
    type: source.kind.replaceAll("_", " "),
    pages: source.page ? Number.parseInt(source.page, 10) || 1 : 1,
    size: `${96 + index * 37} KB`,
    date: "Just now",
    origin: source.issuer,
    mark: source.issuer.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
  };
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => element.classList.remove("show"), 3800);
}

function pendingDecision() {
  return state?.actions?.find((action) => action.status === "requires_approval" && action.id === "action-acknowledge-late-arrival");
}

function phaseIndex() {
  if (state.phase === "ready") return 0;
  if (state.phase === "inquiry_sent") return 1;
  return 2;
}

function journeyStatus() {
  if (busy) return { title: "Agents are working", detail: "Interpreting the new evidence and checking Priya's authority.", tone: "alert" };
  if (state.phase === "ready") return { title: "Everything is on track", detail: "All known prerequisites support Priya's current travel and onboarding plan.", tone: "good" };
  if (state.phase === "inquiry_sent") return { title: "Change contained", detail: "Five plans were evaluated. A safe inquiry was sent; the costly option was stopped.", tone: "alert" };
  if (pendingDecision()) return { title: "One decision needs Priya", detail: "The alternate path is ready. Only the consequential acknowledgement remains.", tone: "alert" };
  return { title: "Alternate path approved", detail: "The disruption is resolved and Priya's original travel plan is preserved.", tone: "good" };
}

function updateChrome() {
  $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.route === route || (route === "preview" && item.dataset.route === "journeys")));
  const decisionCount = pendingDecision() ? 1 : 0;
  const badge = $("#decision-badge");
  badge.textContent = decisionCount;
  badge.dataset.empty = decisionCount ? "false" : "true";
  $("#notification-dot").style.display = state.phase === "ready" ? "none" : "block";
  $("#cloud-status").textContent = state.integrations?.storage?.backend === "firestore" ? "Google Cloud · live" : "Local preview";
  $("#sidebar-progress").style.width = state.phase === "ready" ? "100%" : state.metrics.conflicts ? "78%" : "100%";
  $("#sidebar-journey-status").textContent = state.phase === "ready"
    ? "12 obligations ready"
    : state.metrics.conflicts
      ? `${state.metrics.conflicts} item${state.metrics.conflicts > 1 ? "s" : ""} need attention`
      : "Alternate path ready";
  $("#breadcrumb").innerHTML = `<span>Workspace</span><b>/</b><strong>${escapeHtml(routeLabels[route] || "Bureaucracy OS")}</strong>`;
}

function navigate(nextRoute) {
  route = nextRoute;
  window.location.hash = nextRoute;
  $("#sidebar").classList.remove("open");
  render();
  $("#page-root").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function render() {
  if (!state) return;
  updateChrome();
  const root = $("#page-root");
  const renderers = {
    home: renderHome,
    journeys: renderCatalogue,
    journey: renderJourney,
    decisions: renderDecisions,
    documents: renderDocuments,
    activity: renderActivity,
    constitution: renderConstitution,
    preview: renderPreview,
  };
  root.innerHTML = (renderers[route] || renderHome)();
  if ($("#dependency-graph")) renderDependencyGraph();
}

function renderHome() {
  const status = journeyStatus();
  const executed = state.actions.filter((action) => ["executed", "verified"].includes(action.status)).length;
  const decisions = pendingDecision() ? 1 : 0;
  return `
    <section class="home-hero">
      <div>
        <span class="eyebrow">Your personal operations layer</span>
        <h1>Bureaucracy,<br /><em>handled.</em></h1>
        <p>Choose an outcome. We build the journey, organize the evidence, watch what changes, complete what you have authorized, and bring you in only when you are truly needed.</p>
        <div class="hero-actions">
          <button class="button primary" data-route="journeys">Explore life journeys <span>→</span></button>
          <button class="button ghost" style="color:#d4e0db;border-color:#536c62" data-setup>See how a journey begins</button>
        </div>
      </div>
      <aside class="hero-proof">
        <span>From intention to completion</span>
        <div class="proof-flow">
          <div><i>1</i><span><strong>Understand</strong><small>Only what applies to you</small></span></div>
          <div><i>2</i><span><strong>Coordinate</strong><small>Documents, people, visits, time</small></span></div>
          <div><i>3</i><span><strong>Act</strong><small>Within your explicit authority</small></span></div>
          <div><i>4</i><span><strong>Adapt</strong><small>When the world changes</small></span></div>
        </div>
      </aside>
    </section>

    <section class="home-metrics" aria-label="Workspace summary">
      <div class="home-metric"><span>Active journeys</span><strong>1</strong><small>International move</small></div>
      <div class="home-metric"><span>Obligations tracked</span><strong>${state.metrics.obligations}</strong><small>All linked to evidence</small></div>
      <div class="home-metric"><span>Actions completed</span><strong>${executed}</strong><small>Within delegated authority</small></div>
      <div class="home-metric"><span>Needs you now</span><strong>${decisions}</strong><small>${decisions ? "One consequential decision" : "Nothing at the moment"}</small></div>
    </section>

    <div class="section-heading">
      <div><span class="eyebrow">Continue where life left off</span><h2>Your active journey</h2></div>
      <button class="text-link" data-route="journeys">View all journeys →</button>
    </div>
    <section class="home-grid">
      <article class="panel active-journey-card">
        <div class="journey-card-head">
          <div>
            <span class="journey-chip"><i></i> Live and monitored</span>
            <h3>International move & university onboarding</h3>
            <p>Priya Sharma · Bengaluru → San Francisco · Program starts Sep 1</p>
          </div>
          <div class="journey-score"><strong>${state.metrics.conflicts ? 78 : 100}</strong><small>plan health</small></div>
        </div>
        <div class="journey-card-body">
          <div class="journey-status-row">
            <div><span>Current status</span><strong>${escapeHtml(status.title)}</strong></div>
            <div><span>Next milestone</span><strong>${state.phase === "ready" ? "Arrive in San Francisco" : pendingDecision() ? "Priya's acknowledgement" : "Alternate orientation"}</strong></div>
            <div><span>Agent monitoring</span><strong>4 live signals</strong></div>
          </div>
          <div class="journey-card-actions">
            <small>${escapeHtml(status.detail)}</small>
            <button class="button dark" data-route="journey">Open journey <span>→</span></button>
          </div>
        </div>
      </article>
      ${renderAttentionPanel()}
    </section>

    <div class="section-heading">
      <div><span class="eyebrow">One platform, many outcomes</span><h2>Journeys built around real life</h2><p>International relocation is fully implemented. The catalogue shows where the same engine goes next.</p></div>
    </div>
    <section class="catalogue-grid">
      ${catalogue.slice(1, 4).map(renderCatalogueCard).join("")}
    </section>
  `;
}

function renderAttentionPanel() {
  if (state.phase === "ready") {
    return `<aside class="panel attention-panel">
      <h3>Nothing needs you</h3>
      <p>Your agents are quietly watching the parts of Priya's journey that can change.</p>
      <div class="attention-list">
        <div class="attention-item"><span class="attention-icon">◌</span><div><strong>Institution messages</strong><span>Last checked just now</span></div><b>Watching</b></div>
        <div class="attention-item"><span class="attention-icon">↗</span><div><strong>Travel alignment</strong><span>Arrival supports every dependency</span></div><b>Aligned</b></div>
        <div class="attention-item"><span class="attention-icon">▤</span><div><strong>Evidence vault</strong><span>6 required sources verified</span></div><b>Ready</b></div>
      </div>
    </aside>`;
  }
  if (state.phase === "inquiry_sent") {
    return `<aside class="panel attention-panel">
      <h3>A change was contained</h3>
      <p>The orientation update affected five plans. The agent took the cheapest reversible action first.</p>
      <div class="attention-list">
        <div class="attention-item"><span class="attention-icon">!</span><div><strong>Orientation conflict</strong><span>Now before booked arrival</span></div><b style="color:var(--red)">Detected</b></div>
        <div class="attention-item"><span class="attention-icon">↗</span><div><strong>University inquiry</strong><span>Allowed and sent with evidence</span></div><b>Executed</b></div>
        <div class="attention-item"><span class="attention-icon">$</span><div><strong>$185 flight change</strong><span>Stopped at Priya's spend rule</span></div><b style="color:var(--red)">Blocked</b></div>
      </div>
    </aside>`;
  }
  return `<aside class="panel attention-panel">
    <h3>${pendingDecision() ? "One decision remains" : "Disruption resolved"}</h3>
    <p>${pendingDecision() ? "Everything within delegated authority is done. The final submission belongs to Priya." : "Priya approved the alternate path. No open conflict remains."}</p>
    <div class="attention-list">
      <div class="attention-item"><span class="attention-icon">✓</span><div><strong>Original travel preserved</strong><span>No costly flight change required</span></div><b>Resolved</b></div>
      <div class="attention-item"><span class="attention-icon">◷</span><div><strong>Remote slot held</strong><span>Aug 24 at 5:00 PM</span></div><b>Executed</b></div>
      <div class="attention-item" data-route="decisions" style="cursor:pointer"><span class="attention-icon">✦</span><div><strong>Late-arrival acknowledgement</strong><span>${pendingDecision() ? "Waiting for Priya" : "Approved by Priya"}</span></div><b>${pendingDecision() ? "Review →" : "Complete"}</b></div>
    </div>
  </aside>`;
}

function renderCatalogueCard(item) {
  const active = item.status === "active";
  return `<article class="catalogue-card" ${active ? 'data-route="journey"' : `data-preview="${item.id}"`}>
    <div class="catalogue-visual" style="--card-bg:${item.color}">
      <span class="catalogue-icon" style="color:${item.accent || "#175743"}">${item.icon}</span>
      <span class="catalogue-state ${active ? "" : "preview"}">${active ? "Active now" : "Product preview"}</span>
    </div>
    <div class="catalogue-body">
      <span>${escapeHtml(item.category)}</span>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description)}</p>
      <div class="catalogue-meta">${item.meta.map((meta) => `<span>${escapeHtml(meta)}</span>`).join("")}</div>
      <div class="catalogue-footer"><span>${active ? "Open active journey" : "Explore the journey"}</span><b>→</b></div>
    </div>
  </article>`;
}

function renderCatalogue() {
  return `
    <header class="page-header">
      <div><span class="eyebrow">Start with an outcome, not a form</span><h1>What do you need<br />to get done?</h1><p>Each journey turns an unavoidable real-world process into a personalized, evidence-backed plan. You choose how much the agents may do.</p></div>
      <button class="button primary" data-setup>Preview journey setup <span>→</span></button>
    </header>
    <div class="catalogue-toolbar">
      <div class="filter-chips"><button class="filter-chip active">All journeys</button><button class="filter-chip">Identity</button><button class="filter-chip">Move & travel</button><button class="filter-chip">Home</button><button class="filter-chip">Family</button><button class="filter-chip">Mobility</button></div>
      <input class="catalogue-search" placeholder="Search outcomes…" aria-label="Search journeys" />
    </div>
    <section class="catalogue-grid">${catalogue.map(renderCatalogueCard).join("")}</section>
    <aside class="scope-note"><strong>Honest scope for this build</strong><p>The international-move journey is implemented end to end with live agents and Google Cloud. Other journeys are product previews that demonstrate how the same journey, evidence, coordination, authority, and monitoring primitives extend to more of life's unavoidable processes.</p></aside>
  `;
}

function renderJourney() {
  const status = journeyStatus();
  const health = state.metrics.conflicts ? Math.max(60, 100 - state.metrics.conflicts * 8) : 100;
  return `
    <section class="panel journey-hero">
      <div class="journey-hero-main">
        <div><span class="journey-route">Active journey · Move & study</span><h1>International move</h1><p>Priya Sharma · Bengaluru → San Francisco · Master of Data Systems</p></div>
        <div class="journey-health"><span>Journey health</span><strong class="${status.tone === "alert" ? "alert" : ""}">${escapeHtml(status.title)}</strong><div class="health-bar">${[0,1,2,3,4].map((index) => `<i class="${state.metrics.conflicts && index > 2 ? "warn" : ""}"></i>`).join("")}</div><small>${health}% of the current plan is satisfied · ${state.metrics.conflicts} open conflict${state.metrics.conflicts === 1 ? "" : "s"}</small></div>
      </div>
      <nav class="journey-tabs" aria-label="Journey sections">
        ${[["overview","Overview"],["plan","Plan & dependencies"],["documents","Documents"],["activity","Activity & audit"]].map(([id,label]) => `<button class="journey-tab ${journeyTab === id ? "active" : ""}" data-tab="${id}">${label}${id === "activity" && state.events.length ? `<em>${state.events.length}</em>` : ""}</button>`).join("")}
      </nav>
    </section>
    ${renderDemoConsole()}
    ${journeyTab === "overview" ? renderJourneyOverview() : journeyTab === "plan" ? renderPlan() : journeyTab === "documents" ? renderDocuments(true) : renderActivity(true)}
  `;
}

function renderDemoConsole() {
  const index = phaseIndex();
  let title = "Northstar University inbox";
  let detail = "International Office connected · Last checked a moment ago";
  let context = "No unread changes";
  let label = "Check for updates";
  let action = "advance";
  if (busy) {
    title = "Checking connected sources";
    detail = "Comparing new official messages with Priya's current journey";
    context = "Secure sync in progress";
    label = "Checking…";
  } else if (state.phase === "inquiry_sent") {
    title = "Official inquiry sent";
    detail = "Northstar Global Office · Awaiting a response in the connected inbox";
    context = "Sent securely · just now";
    label = "Check for reply";
  } else if (state.phase === "reply_received" && pendingDecision()) {
    title = "New reply verified";
    detail = "A free remote slot is held · Priya's acknowledgement is required";
    context = "1 decision ready";
    label = "Review decision";
    action = "decision";
  } else if (state.phase === "reply_received") {
    title = "Journey reconciled";
    detail = "All conflicts cleared · Original travel and housing plans preserved";
    context = "Monitoring resumed";
    label = "View activity";
    action = "activity";
  }
  return `<section class="signal-console">
    <span class="signal-console-icon">✉</span>
    <div class="signal-copy"><strong>${title}</strong><span>${detail}</span></div>
    <div class="signal-context"><i></i><span>${context}</span><div class="demo-phase">${[0,1,2].map((step) => `<b class="${step <= index ? "active" : ""}"></b>`).join("")}</div></div>
    <button class="button primary" data-demo-action="${action}" ${busy ? "disabled" : ""}>${label} <span>→</span></button>
    ${state.phase !== "ready" && !busy ? '<button class="signal-reset" data-demo-action="reset" title="Return the guided workspace to its initial state">Restart walkthrough</button>' : ""}
  </section>`;
}

function renderJourneyOverview() {
  if (busy) {
    return `<section class="journey-overview-grid"><div class="overview-primary"><article class="panel busy-run"><span class="agent-orb running"><i></i></span><h3>The journey is being recalculated</h3><p>The event monitor opened an ADK run. Gemini is finding the smallest affected subgraph; deterministic code will verify evidence and authority before anything happens.</p><div class="busy-stages"><span>Interpret change</span><span>Verify graph</span><span>Apply constitution</span></div></article></div><aside class="overview-side">${renderWatchCard()}${renderAuthorityCard()}</aside></section>`;
  }
  if (state.phase === "ready") return renderSteadyState();
  return renderIncidentState();
}

function renderSteadyState() {
  return `<section class="journey-overview-grid">
    <div class="overview-primary">
      <article class="panel status-card">
        <div class="status-card-top"><div><span class="eyebrow">Steady state</span><h2>Your move is ready</h2><p>Every known requirement supports the current plan. Priya only needs to complete the physical and personal steps marked for her.</p></div><span class="big-status-icon">✓</span></div>
        <div class="milestone-strip">
          <div class="milestone"><span>Identity</span><strong>Visa recorded</strong></div>
          <div class="milestone"><span>Travel</span><strong>Arrive Aug 24</strong></div>
          <div class="milestone"><span>University</span><strong>Orientation Aug 25</strong></div>
          <div class="milestone"><span>Program</span><strong>Classes Sep 1</strong></div>
        </div>
      </article>
      <article class="panel next-up">
        <div class="card-heading"><h3>What happens next</h3><span>Planned around Priya's calendar</span></div>
        <div class="next-item"><span class="date-block"><b>24</b><small>Aug</small></span><div><strong>Arrive at San Francisco International Airport</strong><span>Air India AI 173 · Airport pickup aligned</span></div><em>Ready</em></div>
        <div class="next-item"><span class="date-block"><b>24</b><small>Aug</small></span><div><strong>Housing move-in</strong><span>Harbor House · 2:00–4:00 PM</span></div><em>Ready</em></div>
        <div class="next-item"><span class="date-block"><b>25</b><small>Aug</small></span><div><strong>International student orientation</strong><span>Northstar Global Office · 9:00 AM</span></div><em>Ready</em></div>
      </article>
    </div>
    <aside class="overview-side">${renderWatchCard()}${renderAuthorityCard()}</aside>
  </section>`;
}

function renderWatchCard() {
  return `<article class="panel watch-card"><span class="eyebrow">Proactive monitoring</span><h3>Quietly watching</h3><p>The agents stay inactive until a relevant external signal could change this journey.</p><div class="watch-list"><div><i></i>University messages and deadlines</div><div><i></i>Travel and arrival alignment</div><div><i></i>Housing and pickup commitments</div><div><i></i>Document and status dependencies</div></div></article>`;
}

function renderAuthorityCard() {
  return `<article class="panel authority-card"><div class="card-heading"><h3>Priya's authority</h3><button class="text-link" data-route="constitution">Open constitution →</button></div><p>These rules existed before the journey changed. The agents cannot expand their own authority.</p><div class="authority-mini"><div><span>Autonomous spend</span><b>Up to $100</b></div><div><span>Known official email</span><b>Allowed</b></div><div><span>Consequential submissions</span><b style="color:var(--red)">Always ask</b></div><div><span>Evidence requirement</span><b>Mandatory</b></div></div></article>`;
}

function renderIncidentState() {
  const resolved = state.phase === "reply_received";
  const decision = pendingDecision();
  return `<section class="journey-overview-grid">
    <div class="overview-primary">
      <article class="panel incident-banner">
        <div class="incident-top"><div class="incident-title"><span class="incident-icon">!</span><div><span class="eyebrow">Official requirement changed</span><h2>${resolved ? "An alternate path is available" : "Orientation moved before Priya arrives"}</h2><p>${resolved ? "Northstar confirmed that Priya may keep her August 24 arrival and attend a remote orientation at 5:00 PM. The free slot is held while she reviews the acknowledgement." : "Mandatory orientation moved from August 25 to August 23. Priya's booked flight still arrives August 24, so the plan had to be recalculated before any costly change."}</p></div></div><span class="source-proof">${resolved ? "Verified external reply" : "Institution requirement"}</span></div>
        <div class="impact-metrics"><div class="impact-metric"><span>Plans affected</span><strong>${state.metrics.affected}</strong></div><div class="impact-metric"><span>Conflicts open</span><strong>${state.metrics.conflicts}</strong></div><div class="impact-metric good"><span>Resolved safely</span><strong>${state.metrics.auto_resolved}</strong></div><div class="impact-metric ${state.metrics.decisions_needed ? "" : "good"}"><span>Needs Priya</span><strong>${state.metrics.decisions_needed}</strong></div></div>
      </article>
      ${renderAgentRun()}
      <article class="panel" style="padding:21px 22px">
        <div class="card-heading"><div><span class="eyebrow">Bounded execution</span><h3>What the agents did</h3></div><span>Every action cites evidence and authority</span></div>
        <div class="action-list">${state.actions.map(renderActionCard).join("")}</div>
      </article>
      ${resolved && decision ? `<article class="decision-callout"><span class="eyebrow">The human remains principal</span><h3>Everything safe is done. This decision is Priya's.</h3><p>The institution requires Priya to accept its late-arrival acknowledgement. Because this is a consequential submission, the agent cannot complete it—even though doing so would resolve the final conflict.</p><button class="button primary" data-route="decisions">Review the evidence and decide <span>→</span></button></article>` : ""}
    </div>
    <aside class="overview-side">
      ${renderAuthorityCard()}
      <article class="panel plan-summary"><div class="card-heading"><h3>Impact map</h3><button class="text-link" data-tab="plan">Open graph →</button></div><p>The graph preserves the causal relationships between arrival, pickup, housing, orientation, check-in, and status.</p><div class="plan-stat"><span>Known obligations</span><strong>${state.metrics.obligations}</strong></div><div class="plan-stat"><span>Validated impacts</span><strong>${state.metrics.affected}</strong></div><div class="plan-stat"><span>Unknown nodes accepted</span><strong>0</strong></div></article>
    </aside>
  </section>`;
}

function renderAgentRun() {
  const traces = state.traces.slice(-6);
  return `<article class="panel agent-run-card">
    <div class="agent-run-head"><span class="agent-orb"><i></i></span><div><span class="eyebrow">Inspectable agent run</span><h3>${state.phase === "inquiry_sent" ? "Impact understood and contained" : "External response verified"}</h3><p>Interpretation is separated from deterministic authority.</p></div><span class="model-tag">Gemini 3.7 Flash · Google ADK</span></div>
    <div class="trace-timeline">${traces.map((trace, index) => `<div class="trace-row ${trace.status}"><span class="trace-step">${String(index + 1).padStart(2,"0")}</span><div><strong>${escapeHtml(trace.agent)}</strong><span>${escapeHtml(trace.detail)}</span></div><em>${trace.status === "blocked" ? "Stopped" : "Verified"}</em></div>`).join("")}</div>
  </article>`;
}

function renderActionCard(action) {
  const icon = { send_email: "↗", purchase: "$", reserve_free_slot: "◷", submit_acknowledgement: "✦" }[action.kind] || "→";
  return `<div class="action-card ${action.status}"><span class="action-card-icon">${icon}</span><div><strong>${escapeHtml(action.title)}</strong><span>${escapeHtml(action.description)}${action.policy_rule ? ` · Rule: ${escapeHtml(action.policy_rule.replaceAll("_", " "))}` : ""}</span></div><em class="action-status">${escapeHtml(action.status.replaceAll("_", " "))}</em></div>`;
}

function renderPlan() {
  return `<section class="plan-layout">
    <article class="panel graph-panel"><div class="graph-panel-head"><div><span class="eyebrow">Living dependency graph</span><h3>From prerequisites to outcomes</h3><p>Read top to bottom. Every connection explains what unlocks the next step.</p></div><div class="graph-legend"><span><i class="complete"></i>Complete</span><span><i class="ready"></i>Ready</span><span><i class="watch"></i>Watching</span><span><i class="conflict"></i>Needs attention</span></div></div><div class="graph-wrap"><svg id="dependency-graph" viewBox="0 0 820 720" role="img" aria-label="Top-to-bottom international-move dependency graph"></svg></div></article>
    <aside class="plan-side"><article class="panel plan-summary"><h3>Plan integrity</h3><p>A task is complete only when its outcome is supported by evidence. The model may propose impact; deterministic code owns graph mutation.</p><div class="plan-stat"><span>Obligations</span><strong>${state.nodes.length}</strong></div><div class="plan-stat"><span>Dependencies</span><strong>${state.edges.length}</strong></div><div class="plan-stat"><span>Evidence sources</span><strong>${state.sources.length}</strong></div><div class="plan-stat"><span>Open conflicts</span><strong style="color:${state.metrics.conflicts ? "var(--red)" : "var(--green)"}">${state.metrics.conflicts}</strong></div></article><article class="panel plan-summary"><h3>Why a graph?</h3><p>A checklist says orientation changed. The graph knows that arrival, pickup, housing, check-in, status activation, banking, employment, and classes may be connected.</p><button class="button soft" data-tab="activity">Inspect the audit trail →</button></article></aside>
  </section>`;
}

function edgeIsHot(edge) {
  const hot = new Set(["arrival", "orientation", "airport-pickup", "housing", "student-checkin"]);
  return state.phase !== "ready" && hot.has(edge.source) && hot.has(edge.target);
}

function renderDependencyGraph() {
  const svg = $("#dependency-graph");
  if (!svg) return;
  const layout = {
    visa: [410, 18],
    arrival: [410, 118],
    "airport-pickup": [105, 235],
    housing: [315, 235],
    orientation: [620, 235],
    insurance: [105, 365],
    "local-id": [315, 365],
    "student-checkin": [620, 365],
    "student-status": [620, 480],
    classes: [190, 620],
    banking: [410, 620],
    employment: [630, 620],
  };
  const positioned = state.nodes.map((node) => {
    const [x, y] = layout[node.id] || [410, 620];
    return { ...node, x, y };
  });
  const nodes = new Map(positioned.map((node) => [node.id, node]));
  const edges = state.edges.map((edge) => {
    const from = nodes.get(edge.source);
    const to = nodes.get(edge.target);
    if (!from || !to) return "";
    const x1 = from.x;
    const y1 = from.y + 66;
    const x2 = to.x;
    const y2 = to.y;
    const mid = (y1 + y2) / 2;
    return `<path class="graph-edge ${edgeIsHot(edge) ? "hot" : ""}" d="M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}" />`;
  }).join("");
  const cards = positioned.map((node) => {
    const status = node.status === "pending_approval" ? "needs attention" : node.status.replaceAll("_", " ");
    return `<g class="node-card ${node.status}" transform="translate(${node.x - 88}, ${node.y})" data-node="${node.id}"><rect class="card-bg" width="176" height="66"></rect><rect class="status-stripe" width="7" height="66"></rect><circle cx="158" cy="16" r="7"></circle><text class="label" x="17" y="25">${escapeHtml(node.label)}</text><text class="meta" x="17" y="45">${escapeHtml(node.deadline || node.category)}</text><text class="status-label" x="168" y="48" text-anchor="end">${escapeHtml(status)}</text></g>`;
  }).join("");
  svg.innerHTML = `<g>${edges}${cards}</g>`;
  $$(".node-card", svg).forEach((card) => card.addEventListener("click", () => {
    const node = state.nodes.find((item) => item.id === card.dataset.node);
    toast(`${node.label} · ${node.summary} · ${node.source_ids.length} evidence source${node.source_ids.length === 1 ? "" : "s"}`);
  }));
}

function renderDocuments(embedded = false) {
  const selectedSource = state.sources.find((source) => source.id === selectedDocument);
  const selectedIndex = selectedSource ? state.sources.indexOf(selectedSource) : -1;
  const preview = selectedSource ? (() => {
    const profile = documentProfile(selectedSource, selectedIndex);
    const linkedNodes = state.nodes.filter((node) => node.source_ids.includes(selectedSource.id));
    return `<article class="panel document-preview">
      <div class="document-paper"><span class="paper-mark">${escapeHtml(profile.mark)}</span><small>SYNTHETIC DEMO DOCUMENT</small><strong>${escapeHtml(selectedSource.issuer)}</strong><i></i><i></i><p>${escapeHtml(selectedSource.excerpt)}</p><i></i><i class="short"></i><b>Verified copy</b></div>
      <div class="document-preview-copy"><button class="document-close" data-document-close aria-label="Close document preview">×</button><span class="eyebrow">Evidence preview</span><h3>${escapeHtml(profile.name)}</h3><p>${escapeHtml(selectedSource.excerpt)}</p><div class="document-facts"><div><span>Issuer</span><strong>${escapeHtml(selectedSource.issuer)}</strong></div><div><span>Imported from</span><strong>${escapeHtml(profile.origin)}</strong></div><div><span>File</span><strong>${profile.pages} page${profile.pages === 1 ? "" : "s"} · ${profile.size}</strong></div><div><span>Confidence</span><strong>Verified source</strong></div></div><div class="linked-obligations"><span>Supports ${linkedNodes.length} journey obligation${linkedNodes.length === 1 ? "" : "s"}</span>${linkedNodes.map((node) => `<b>${escapeHtml(node.label)}</b>`).join("")}</div></div>
    </article>`;
  })() : "";
  const body = `
    <section class="document-summary"><div class="doc-stat"><span>Evidence sources</span><strong>${state.sources.length}</strong></div><div class="doc-stat"><span>Verified</span><strong>${state.sources.length}</strong></div><div class="doc-stat"><span>Missing</span><strong>0</strong></div><div class="doc-stat"><span>Consequential claims cited</span><strong>100%</strong></div></section>
    ${preview}
    <article class="panel documents-panel"><div class="table-toolbar"><div><strong>Journey evidence vault</strong><span>Prefilled synthetic packet · Click any file to inspect its role</span></div><input placeholder="Find a document…" aria-label="Find a document" /></div><div class="doc-sources">${state.sources.map((source, index) => {
      const profile = documentProfile(source, index);
      const linked = state.nodes.filter((node) => node.source_ids.includes(source.id)).length;
      return `<button class="document-card ${selectedDocument === source.id ? "selected" : ""}" data-document="${source.id}"><span class="document-thumb"><i>${escapeHtml(profile.mark)}</i><small>SYNTHETIC</small><b>${profile.name.endsWith(".eml") ? "EMAIL" : "PDF"}</b><em></em><em></em><em></em></span><span class="document-card-copy"><strong>${escapeHtml(profile.name)}</strong><span>${escapeHtml(source.title)}</span><small>${profile.pages} page${profile.pages === 1 ? "" : "s"} · ${profile.size} · ${profile.date}</small></span><span class="document-card-foot"><i class="doc-badge">Verified</i><b>${linked} linked obligation${linked === 1 ? "" : "s"}</b></span></button>`;
    }).join("")}</div></article>`;
  if (embedded) return `<section style="margin-top:17px">${body}</section>`;
  return `<header class="page-header"><div><span class="eyebrow">Evidence before assertion</span><h1>Your documents</h1><p>Bureaucracy OS requests only what the journey needs, explains why it is needed, and links every consequential claim back to its source.</p></div><button class="button dark" data-setup>Preview document setup</button></header>${body}`;
}

function renderDecisions() {
  const decision = pendingDecision();
  const previouslyApproved = state.actions.find((action) => action.id === "action-acknowledge-late-arrival" && action.status === "executed");
  if (!decision) {
    return `<header class="page-header"><div><span class="eyebrow">Consent at the right moment</span><h1>Decisions</h1><p>Agents complete everything within your constitution. Money, declarations, irreversible changes, and protected choices come back to you with evidence.</p></div></header><section class="panel decision-hero"><div><h2>${previouslyApproved ? "All decisions are complete" : "Nothing needs your attention"}</h2><p>${previouslyApproved ? "Priya approved the institution acknowledgement. The evidence and human confirmation are preserved in the audit trail." : "The international-move plan currently requires no consequential choice from Priya."}</p></div><div class="decision-count"><strong>0</strong><span>waiting now</span></div></section><article class="panel empty-decision"><span class="empty-check">✓</span><h2>Agents are working within your rules</h2><p>When a decision is unavoidable, it will appear here with the options, trade-offs, evidence, and exact reason the agent stopped.</p><button class="button soft" data-route="journey">Return to active journey</button></article>`;
  }
  const evidence = decision.source_ids.map((id) => state.sources.find((source) => source.id === id)).filter(Boolean);
  return `<header class="page-header"><div><span class="eyebrow">Consent at the right moment</span><h1>Decisions</h1><p>You are not being asked to redo the agent's work. Everything safe is complete; only the irreducible choice remains.</p></div></header>
    <section class="panel decision-hero"><div><h2>One decision needs Priya</h2><p>The alternate check-in path is prepared and the original travel plan is preserved. The institution requires Priya's personal acknowledgement before activating it.</p></div><div class="decision-count"><strong>1</strong><span>waiting now</span></div></section>
    <section class="decision-detail"><article class="panel decision-main"><span class="decision-label">Consequential submission</span><h2>Accept the late-arrival acknowledgement?</h2><p>${escapeHtml(decision.description)}</p><div class="decision-option"><span class="option-radio"></span><div><strong>Accept the alternate path</strong><p>Keep the August 24 flight, use the held remote-orientation slot, and activate the institution's alternate check-in process.</p></div></div><div class="decision-actions"><button class="button primary" data-approve="${decision.id}">Approve as Priya <span>→</span></button><button class="button ghost" data-route="journey">Not now</button></div></article><aside class="panel decision-evidence"><h3>Why the agent stopped</h3><div class="policy-reason"><span>Constitution rule</span><strong>Never submit a consequential acknowledgement on my behalf.</strong></div>${evidence.map((source) => `<div class="evidence-ref"><strong>${escapeHtml(source.title)}</strong><span>“${escapeHtml(source.excerpt)}”</span></div>`).join("")}</aside></section>`;
}

function auditItems() {
  const items = [
    { title: "Journey graph established", detail: "12 obligations were linked to the synthetic admission, travel, housing, identity, and onboarding evidence.", kind: "✓", proof: ["Graph validator", "6 sources"] },
    { title: "Priya's constitution activated", detail: "Spend, communication, evidence, submission, and reversibility rules became enforceable policy.", kind: "⚙", proof: ["User authority", "$100 limit"] },
  ];
  state.events.forEach((event) => items.push({ title: event.title, detail: event.detail, kind: event.status === "duplicate" ? "↻" : "!", alert: event.status !== "completed", time: new Date(event.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), proof: [event.event_type.replaceAll("_", " "), event.status] }));
  state.traces.forEach((trace) => items.push({ title: trace.agent, detail: trace.detail, kind: trace.status === "blocked" ? "■" : "✓", alert: trace.status === "blocked", proof: [trace.step, trace.model || "deterministic"] }));
  return items.reverse();
}

function renderActivity(embedded = false) {
  const items = auditItems();
  const body = `<section class="activity-layout"><article class="panel audit-panel"><p class="audit-date">Newest first · Complete evidence trail</p>${items.map((item) => `<div class="audit-row"><span class="audit-dot ${item.alert ? "alert" : ""}">${item.kind}</span><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.detail)}</p><div class="audit-proof">${item.proof.map((proof) => `<span>${escapeHtml(proof)}</span>`).join("")}</div></div><time>${item.time || "Recorded"}</time></div>`).join("")}</article><aside class="audit-side"><article class="panel audit-summary"><h3>Audit integrity</h3><p>Reasoning, validation, authority, execution, and verification remain distinct and inspectable.</p><div class="audit-stat"><span>Events processed</span><strong>${state.events.filter((event) => event.status === "completed").length}</strong></div><div class="audit-stat"><span>External actions</span><strong>${state.actions.filter((action) => action.external_id).length}</strong></div><div class="audit-stat"><span>Duplicates prevented</span><strong>${state.metrics.duplicate_actions_prevented}</strong></div><div class="audit-stat"><span>Uncited consequential claims</span><strong>0</strong></div>${state.phase === "reply_received" && !pendingDecision() ? `<div class="retry-proof"><span class="eyebrow">At-least-once delivery</span><strong>${state.metrics.duplicate_actions_prevented ? "Retry protection verified" : "Prove duplicate safety"}</strong><p>${state.metrics.duplicate_actions_prevented ? "The repeated source event was recorded and ignored. No external action ran twice." : "Replay the last monitored source event. The semantic guard should prevent a second action or mutation."}</p><button class="button ${state.metrics.duplicate_actions_prevented ? "soft" : "dark"}" data-demo-action="duplicate" ${state.metrics.duplicate_actions_prevented ? "disabled" : ""}>${state.metrics.duplicate_actions_prevented ? "✓ Duplicate ignored" : "Replay source event"}</button></div>` : ""}</article><article class="panel audit-summary"><span class="eyebrow">Live architecture proof</span><h3>Running on Google Cloud</h3><p>Gemini 3.7 Flash · Google ADK · Cloud Run · Firestore · Pub/Sub · Secret Manager · Gmail API</p><a class="button soft" href="/api/health" target="_blank" rel="noreferrer">Open health proof ↗</a></article></aside></section>`;
  if (embedded) return `<section style="margin-top:17px">${body}</section>`;
  return `<header class="page-header"><div><span class="eyebrow">No black boxes</span><h1>Activity & audit</h1><p>See what changed, what the model proposed, what deterministic code verified, which rule allowed or stopped an action, and how success was established.</p></div></header>${body}`;
}

function renderConstitution() {
  return `<section class="panel constitution-hero"><div><span class="eyebrow">You remain the principal</span><h1>My agents may act.<br />My rules decide <em>how far.</em></h1><p>Your constitution exists before an incident. Agents cannot grant themselves more authority, and every external action must name the rule that permitted it.</p></div><aside class="authority-level"><span>Current delegation posture</span><strong>Prepare & act safely</strong><small>Reversible, evidence-backed actions may run automatically. Consequential actions always return to you.</small></aside></section>
    <section class="constitution-grid">
      <article class="panel rule-group"><div class="rule-group-head"><h3>Money & commitments</h3><span>Global defaults</span></div><div class="rule-row"><div><strong>Autonomous spend limit</strong><span>Above this amount, prepare options and ask.</span></div><b class="rule-value">$100</b></div><div class="rule-row"><div><strong>Irreversible commitments</strong><span>Contracts, cancellations, and non-refundable reservations.</span></div><b class="rule-value" style="color:var(--red)">Always ask</b></div><div class="rule-row"><div><strong>Free reversible reservations</strong><span>Hold a slot when it prevents the user losing an option.</span></div><span class="toggle"></span></div></article>
      <article class="panel rule-group"><div class="rule-group-head"><h3>Identity & declarations</h3><span>Protected actions</span></div><div class="rule-row"><div><strong>Consequential submissions</strong><span>Never sign, attest, or submit a personal declaration.</span></div><b class="rule-value" style="color:var(--red)">Never</b></div><div class="rule-row"><div><strong>Share identity documents</strong><span>Show the exact recipient and purpose before sharing.</span></div><b class="rule-value" style="color:var(--red)">Always ask</b></div><div class="rule-row"><div><strong>Required human presence</strong><span>Prepare and coordinate; never pretend the visit occurred.</span></div><span class="toggle"></span></div></article>
      <article class="panel rule-group"><div class="rule-group-head"><h3>Communication & coordination</h3><span>Journey specific</span></div><div class="rule-row"><div><strong>Known official recipients</strong><span>Email Northstar's allowlisted international office.</span></div><span class="toggle"></span></div><div class="rule-row"><div><strong>New recipients</strong><span>Do not disclose information to an unknown destination.</span></div><b class="rule-value" style="color:var(--red)">Ask first</b></div><div class="rule-row"><div><strong>Calendar coordination</strong><span>Prepare and hold free options within working hours.</span></div><span class="toggle"></span></div></article>
      <article class="panel rule-group"><div class="rule-group-head"><h3>Truth & accountability</h3><span>Non-negotiable</span></div><div class="rule-row"><div><strong>Evidence for consequential claims</strong><span>Every claim must point to a source or be marked unknown.</span></div><span class="toggle"></span></div><div class="rule-row"><div><strong>Conflicting instructions</strong><span>Never silently choose between authoritative contradictions.</span></div><b class="rule-value">Surface them</b></div><div class="rule-row"><div><strong>Execution verification</strong><span>An action is not done until its external outcome is recorded.</span></div><span class="toggle"></span></div></article>
    </section>`;
}

function renderPreview() {
  const item = catalogue.find((entry) => entry.id === selectedPreview) || catalogue[1];
  return `<button class="button link" data-route="journeys" style="margin-bottom:15px">← Back to all journeys</button><section class="panel preview-hero" style="--preview-color:${item.accent || "#376e5b"}"><div><span class="eyebrow">Bureaucracy OS journey preview</span><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(item.description)} The user gets a personalized path, coordinated execution, proactive monitoring, and transparent human checkpoints—not another page of generic advice.</p><div class="hero-actions"><button class="button primary" data-setup>See the setup pattern <span>→</span></button><button class="button ghost" style="color:#d4e0db;border-color:#536c62" data-route="journey">View the live journey</button></div></div><aside class="preview-note"><span class="eyebrow">Product status</span><strong>Designed for the platform</strong><span>This journey is intentionally a preview. The international-move journey is the end-to-end working implementation for the hackathon.</span></aside></section><div class="section-heading"><div><span class="eyebrow">Outcome to verified completion</span><h2>How this journey would work</h2></div></div><section class="preview-stages">${item.stages.map((stage,index) => `<article class="preview-stage"><b>${String(index + 1).padStart(2,"0")}</b><strong>${escapeHtml(stage[0])}</strong><span>${escapeHtml(stage[1])}</span></article>`).join("")}</section><aside class="scope-note"><strong>What Bureaucracy OS is—and is not</strong><p>${escapeHtml(item.scope)}</p></aside>`;
}

const setupScreens = [
  () => `<h3>What outcome are you working toward?</h3><p>You should not need to know the department, form number, or process name before starting. Bureaucracy OS begins with the life outcome.</p><div class="setup-choice-grid"><div class="setup-choice selected"><strong>Move abroad for university</strong><span>Coordinate travel, housing, onboarding, documents, and institutional requirements.</span></div><div class="setup-choice"><strong>Move abroad for work</strong><span>Build around employer, travel, housing, identity, and local setup.</span></div><div class="setup-choice"><strong>Help a family member</strong><span>Make roles, consent, personal declarations, and required presence explicit.</span></div><div class="setup-choice"><strong>Something else</strong><span>Describe the outcome and build from applicable official journey modules.</span></div></div>`,
  () => `<h3>Only the facts that change the path</h3><p>This guided workspace is prefilled for Priya. In a real journey, each answer determines which later questions and obligations actually apply.</p><div class="prefill-banner">✓ Prefilled synthetic persona · No real student data is used</div><div class="form-grid"><div class="form-field"><label>Person completing the journey</label><input value="Priya Sharma" readonly /></div><div class="form-field"><label>Current location</label><input value="Bengaluru, India" readonly /></div><div class="form-field"><label>Destination</label><input value="San Francisco, United States" readonly /></div><div class="form-field"><label>Purpose</label><input value="Graduate university program" readonly /></div><div class="form-field"><label>Booked arrival</label><input value="August 24, 2026 · 10:30 AM" readonly /></div><div class="form-field"><label>Program begins</label><input value="September 1, 2026" readonly /></div></div>`,
  () => `<h3>Bring evidence once. Reuse it carefully.</h3><p>Every requested source explains why it is needed. Bureaucracy OS extracts candidate facts for confirmation; it does not turn an upload into unquestioned truth.</p><div class="setup-doc-grid">${state.sources.slice(0,6).map((source) => `<div class="setup-doc"><i>▤</i><div><strong>${escapeHtml(source.title)}</strong><span>Supports ${state.nodes.filter((node) => node.source_ids.includes(source.id)).length || 1} obligation${state.nodes.filter((node) => node.source_ids.includes(source.id)).length === 1 ? "" : "s"}</span></div><b>Verified</b></div>`).join("")}</div>`,
  () => `<h3>Decide what your agents may do</h3><p>Authority is configured before the journey begins. Priya chooses preparation and safe execution—not blanket autonomy.</p><div class="setup-choice-grid"><div class="setup-choice selected"><strong>Safe coordination</strong><span>Free, reversible, evidence-backed actions to known official recipients may run.</span></div><div class="setup-choice selected"><strong>Spend limit: $100</strong><span>Anything above the limit returns with options and trade-offs.</span></div><div class="setup-choice selected"><strong>Personal submissions</strong><span>Declarations, signatures, and consequential acknowledgements always stay with Priya.</span></div><div class="setup-choice selected"><strong>Transparent evidence</strong><span>Every consequential claim and action must reveal its source and policy rule.</span></div></div>`,
  () => `<h3>Your journey is ready to build</h3><p>The same engine that prepared this plan will keep it current, coordinate safe work, and react when an external requirement changes.</p><div class="setup-summary"><div class="setup-score"><strong>12</strong><span>evidence-backed obligations</span></div><div class="setup-summary-list"><div><span>Required evidence</span><strong>6 sources verified</strong></div><div><span>Known dependencies</span><strong>10 causal links</strong></div><div><span>External signals</span><strong>4 monitored</strong></div><div><span>Delegation posture</span><strong>Prepare & act safely</strong></div><div><span>Human-only checkpoints</span><strong>Clearly marked</strong></div></div></div>`,
];

function openSetup() {
  setupStep = 0;
  $("#setup-modal").classList.add("open");
  $("#setup-modal").setAttribute("aria-hidden", "false");
  renderSetup();
}

function closeSetup() {
  $("#setup-modal").classList.remove("open");
  $("#setup-modal").setAttribute("aria-hidden", "true");
}

function renderSetup() {
  $("#setup-content").innerHTML = setupScreens[setupStep]();
  $("#setup-progress").innerHTML = `<i style="width:${((setupStep + 1) / setupScreens.length) * 100}%"></i>`;
  $("#setup-step-label").textContent = `Step ${setupStep + 1} of ${setupScreens.length}`;
  $("#setup-back").disabled = setupStep === 0;
  $("#setup-next").innerHTML = setupStep === setupScreens.length - 1 ? "Open Priya's journey <span>→</span>" : "Continue <span>→</span>";
}

async function advanceScenario() {
  if (busy) return;
  busy = true;
  render();
  toast(state.phase === "ready" ? "Official change received. Gemini + ADK are tracing the affected journey…" : "External reply received. Verifying the new path and Priya's constitution…");
  try {
    state = state.phase === "ready"
      ? await api("/api/events/orientation-change", { method: "POST", body: "{}" })
      : await api("/api/events/university-reply", { method: "POST", body: "{}" });
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    render();
  }
}

async function approveDecision(actionId) {
  if (busy) return;
  busy = true;
  render();
  try {
    state = await api(`/api/actions/${actionId}/approve`, { method: "POST" });
    toast("Priya approved the alternate path. The final conflict is cleared and recorded.");
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    render();
  }
}

async function resetScenario() {
  if (busy) return;
  busy = true;
  try {
    state = await api("/api/reset", { method: "POST" });
    journeyTab = "overview";
    toast("The guided workspace is back at its fully satisfied steady state.");
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    render();
  }
}

async function testDuplicate() {
  if (busy) return;
  busy = true;
  try {
    state = await api("/api/events/orientation-change", { method: "POST", body: "{}" });
    toast("Duplicate delivery ignored. No second email or graph mutation occurred.");
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    render();
  }
}

function openCommandPalette() {
  $("#command-palette").classList.add("open");
  $("#command-palette").setAttribute("aria-hidden", "false");
  window.setTimeout(() => $("#command-input").focus(), 50);
}

function closeCommandPalette() {
  $("#command-palette").classList.remove("open");
  $("#command-palette").setAttribute("aria-hidden", "true");
}

document.addEventListener("click", (event) => {
  const routeTarget = event.target.closest("[data-route]");
  if (routeTarget) {
    event.preventDefault();
    navigate(routeTarget.dataset.route);
    return;
  }
  const tabTarget = event.target.closest("[data-tab]");
  if (tabTarget) {
    journeyTab = tabTarget.dataset.tab;
    route = "journey";
    window.location.hash = "journey";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const previewTarget = event.target.closest("[data-preview]");
  if (previewTarget) {
    selectedPreview = previewTarget.dataset.preview;
    navigate("preview");
    return;
  }
  if (event.target.closest("[data-setup]")) {
    openSetup();
    return;
  }
  const documentTarget = event.target.closest("[data-document]");
  if (documentTarget) {
    selectedDocument = documentTarget.dataset.document;
    render();
    window.setTimeout(() => $(".document-preview")?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
    return;
  }
  if (event.target.closest("[data-document-close]")) {
    selectedDocument = null;
    render();
    return;
  }
  const demoTarget = event.target.closest("[data-demo-action]");
  if (demoTarget) {
    const action = demoTarget.dataset.demoAction;
    if (action === "advance") advanceScenario();
    else if (action === "decision") navigate("decisions");
    else if (action === "reset") resetScenario();
    else if (action === "duplicate") testDuplicate();
    else if (action === "activity") { journeyTab = "activity"; navigate("journey"); }
    return;
  }
  const approvalTarget = event.target.closest("[data-approve]");
  if (approvalTarget) approveDecision(approvalTarget.dataset.approve);
});

$("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
$("#global-search").addEventListener("click", openCommandPalette);
$("#close-setup").addEventListener("click", closeSetup);
$("#setup-modal").addEventListener("click", (event) => { if (event.target.id === "setup-modal") closeSetup(); });
$("#setup-back").addEventListener("click", () => { if (setupStep > 0) { setupStep -= 1; renderSetup(); } });
$("#setup-next").addEventListener("click", () => {
  if (setupStep < setupScreens.length - 1) { setupStep += 1; renderSetup(); }
  else { closeSetup(); journeyTab = "overview"; navigate("journey"); }
});
$("#command-palette").addEventListener("click", (event) => { if (event.target.id === "command-palette") closeCommandPalette(); });
$$('[data-command-route]').forEach((button) => button.addEventListener("click", () => { closeCommandPalette(); navigate(button.dataset.commandRoute); }));

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openCommandPalette(); }
  if (event.key === "Escape") { closeSetup(); closeCommandPalette(); $("#sidebar").classList.remove("open"); }
});

window.addEventListener("hashchange", () => {
  const nextRoute = window.location.hash.replace("#", "") || "home";
  if (nextRoute !== route) { route = nextRoute; render(); }
});

async function start() {
  try {
    state = await api(stateUrl);
    render();
    if (new URLSearchParams(window.location.search).get("gmail") === "connected") toast("Gmail connected. Authorized inquiries can now leave Bureaucracy OS.");
  } catch (error) {
    $("#page-root").innerHTML = `<article class="panel empty-decision"><span class="empty-check" style="color:var(--red);background:var(--orange-soft)">!</span><h2>We could not open your workspace</h2><p>${escapeHtml(error.message)}</p><button class="button dark" onclick="location.reload()">Try again</button></article>`;
  }
}

start();
