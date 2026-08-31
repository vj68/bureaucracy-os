const stateUrl = "/api/state";
let state = null;
let busy = false;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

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

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 3300);
}

function metric(label, value, tone = "") {
  return `<div class="metric ${tone}"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderMetrics() {
  const m = state.metrics;
  $("#metrics").innerHTML = [
    metric("Obligations mapped", m.obligations),
    metric("Affected by change", m.affected, m.affected ? "alert" : ""),
    metric("Conflicts open", m.conflicts, m.conflicts ? "alert" : "good"),
    metric("Resolved by agent", m.auto_resolved, m.auto_resolved ? "good" : ""),
    metric("Needs Priya", m.decisions_needed, m.decisions_needed ? "alert" : "good"),
  ].join("");
}

function renderHero() {
  $("#persona-name").textContent = state.persona.name;
  $("#persona-route").textContent = state.persona.route;
  const outcome = $("#hero-outcome");
  const copy = $("#hero-copy");
  if (state.phase === "ready") {
    outcome.innerHTML = `<span class="outcome-label">Current outcome</span><strong>${state.metrics.obligations}</strong><span>obligations mapped to evidence</span>`;
    copy.textContent = "Priya is moving from Bengaluru to San Francisco. Her documents are mapped, her permissions are explicit, and her agent is watching the dependencies.";
  } else if (state.phase === "inquiry_sent") {
    outcome.innerHTML = `<span class="outcome-label">Change impact</span><strong>${state.metrics.affected}</strong><span>plans affected by one email</span>`;
    copy.textContent = "Orientation moved before Priya's booked arrival. The agent traced the consequences, sent a permitted inquiry, and blocked a costly flight change.";
  } else {
    outcome.innerHTML = `<span class="outcome-label">Human attention</span><strong>${state.metrics.decisions_needed}</strong><span>decision left for Priya</span>`;
    copy.textContent = "The institution supplied an alternate path. The agent kept Priya's travel intact, held the free slot, and stopped at the one acknowledgement only she may submit.";
  }
}

function phaseRank(phase) {
  return { ready: 0, change_detected: 1, inquiry_sent: 1, reply_received: 2 }[phase] || 0;
}

function renderControls() {
  const rank = phaseRank(state.phase);
  $$(".phase").forEach((el, index) => el.classList.toggle("active", index <= rank));
  const label = $("#advance-label");
  const button = $("#advance-button");
  if (state.phase === "ready") label.textContent = "Deliver changed email";
  else if (state.phase === "inquiry_sent") label.textContent = "Deliver university reply";
  else label.textContent = "Run duplicate-event check";
  button.disabled = busy;
  $("#reset-button").disabled = busy;
}

function edgeIsHot(edge) {
  const hot = new Set(["arrival", "orientation", "airport-pickup", "housing", "student-checkin"]);
  return state.phase !== "ready" && hot.has(edge.source) && hot.has(edge.target);
}

function renderGraph() {
  const svg = $("#dependency-graph");
  const nodes = new Map(state.nodes.map((node) => [node.id, node]));
  const lines = state.edges.map((edge) => {
    const from = nodes.get(edge.source);
    const to = nodes.get(edge.target);
    if (!from || !to) return "";
    const x1 = from.x + 68;
    const y1 = from.y + 24;
    const x2 = to.x - 68;
    const y2 = to.y + 24;
    const mid = (x1 + x2) / 2;
    return `<path class="graph-edge ${edgeIsHot(edge) ? "hot" : ""}" d="M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}" />`;
  }).join("");

  const cards = state.nodes.map((node) => {
    const deadline = node.deadline || node.category;
    return `<g class="node-card ${node.status}" transform="translate(${node.x - 68}, ${node.y})" data-node="${node.id}">
      <rect width="136" height="48"></rect>
      <circle cx="13" cy="13" r="5"></circle>
      <text class="label" x="25" y="17">${escapeHtml(node.label)}</text>
      <text class="meta" x="13" y="36">${escapeHtml(deadline)}</text>
    </g>`;
  }).join("");
  svg.innerHTML = `<g>${lines}${cards}</g>`;
  $("#graph-version").textContent = `State version ${state.version}`;
  $$(".node-card").forEach((card) => card.addEventListener("click", () => showNode(card.dataset.node)));
}

function showNode(nodeId) {
  const node = state.nodes.find((item) => item.id === nodeId);
  const evidence = node.source_ids.map((id) => state.sources.find((source) => source.id === id)).filter(Boolean);
  toast(`${node.label}: ${node.summary}${evidence.length ? ` · ${evidence.length} source${evidence.length > 1 ? "s" : ""}` : ""}`);
}

function renderAgent() {
  const title = $("#agent-state-title");
  const summary = $("#agent-summary");
  if (state.phase === "ready") {
    title.textContent = "Quietly watching";
    summary.textContent = "No intervention is needed. The current travel plan satisfies the known onboarding path.";
  } else if (state.phase === "inquiry_sent") {
    title.textContent = "Impact understood";
    summary.textContent = "A zero-cost inquiry was authorized. A $185 flight change was stopped at Priya's policy boundary.";
  } else {
    title.textContent = "One decision remains";
    summary.textContent = "The alternate path is verified. Two conflicts were handled; Priya must approve the institution's acknowledgement.";
  }
  const list = $("#trace-list");
  if (!state.traces.length) {
    list.innerHTML = `<div class="empty-state">A changed requirement will wake the agent.</div>`;
    return;
  }
  list.innerHTML = state.traces.slice(-6).map((trace, index) => `<div class="trace ${trace.status}">
    <span class="trace-index">${String(index + 1).padStart(2, "0")}</span>
    <div><strong>${escapeHtml(trace.agent)}</strong><span>${escapeHtml(trace.detail)}</span></div>
  </div>`).join("");
}

function iconForAction(kind) {
  return { send_email: "↗", purchase: "$", reserve_free_slot: "✓", submit_acknowledgement: "✦" }[kind] || "→";
}

function renderActions() {
  const list = $("#actions-list");
  if (!state.actions.length) {
    list.innerHTML = `<div class="empty-state wide">No action has been proposed.</div>`;
    return;
  }
  list.innerHTML = state.actions.map((action) => `<article class="action-card ${action.status}">
    <div class="action-icon">${iconForAction(action.kind)}</div>
    <div>
      <strong>${escapeHtml(action.title)}</strong>
      <p>${escapeHtml(action.description)}${action.policy_rule ? ` · Policy: ${escapeHtml(action.policy_rule.replaceAll("_", " "))}` : ""}</p>
      ${action.status === "requires_approval" && action.id === "action-acknowledge-late-arrival" ? `<button class="approve-button" data-approve="${action.id}">Review & approve as Priya</button>` : ""}
    </div>
    <span class="status-badge">${escapeHtml(action.status.replaceAll("_", " "))}</span>
  </article>`).join("");
  $$('[data-approve]').forEach((button) => button.addEventListener("click", () => approve(button.dataset.approve)));
}

function renderEvidence() {
  $("#evidence-count").textContent = `${state.sources.length} sources`;
  $("#evidence-stack").innerHTML = [...state.sources].reverse().map((source) => `<article class="evidence">
    <div class="evidence-top"><strong>${escapeHtml(source.title)}</strong><em>${escapeHtml(source.kind.replaceAll("_", " "))}</em></div>
    <p>“${escapeHtml(source.excerpt)}”</p>
  </article>`).join("");
}

function render() {
  const storageBackend = state.integrations?.storage?.backend;
  $("#cloud-status").textContent = storageBackend === "firestore"
    ? "Google Cloud · live deployment"
    : "Google Cloud · local preview";
  renderHero();
  renderControls();
  renderMetrics();
  renderGraph();
  renderAgent();
  renderActions();
  renderEvidence();
}

async function advance() {
  if (busy) return;
  busy = true;
  renderControls();
  try {
    if (state.phase === "ready") {
      toast("External change received · Gemini + ADK are tracing consequences…");
      state = await api("/api/events/orientation-change", { method: "POST", body: "{}" });
    } else if (state.phase === "inquiry_sent") {
      toast("External reply received · verifying evidence and policy…");
      state = await api("/api/events/university-reply", { method: "POST", body: "{}" });
    } else {
      state = await api("/api/events/orientation-change", { method: "POST", body: "{}" });
      toast("Duplicate event ignored. No second email was sent.");
    }
    render();
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    renderControls();
  }
}

async function reset() {
  if (busy) return;
  busy = true;
  renderControls();
  try {
    state = await api("/api/reset", { method: "POST" });
    render();
    toast("Scenario reset to the evidence-backed starting state.");
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    renderControls();
  }
}

async function approve(actionId) {
  if (busy) return;
  busy = true;
  renderControls();
  try {
    state = await api(`/api/actions/${actionId}/approve`, { method: "POST" });
    render();
    toast("Priya approved the acknowledgement. The remaining conflict is cleared.");
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    renderControls();
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[character]);
}

async function start() {
  $("#advance-button").addEventListener("click", advance);
  $("#reset-button").addEventListener("click", reset);
  try {
    state = await api(stateUrl);
    render();
    if (new URLSearchParams(window.location.search).get("gmail") === "connected") {
      toast("Gmail connected. Authorized inquiries can now leave the application.");
    }
  } catch (error) {
    toast(error.message);
  }
}

start();
