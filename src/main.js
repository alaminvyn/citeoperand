import './style.css';
import { BASE_EXPLORER, BASE_VERIFIER, verifyOnBase } from './base.js';
import { CASE_URL, RELEASES } from './proof.js';
import { createBundle, MAX_BUNDLE_BYTES, parseBundle, recompute } from './report.js';

const nodes = Object.fromEntries(
  ['claims', 'graph', 'inspector', 'feedback', 'base-feedback', 'verify-base', 'bundle-file', 'import', 'export']
    .map(id => [id, document.getElementById(id)])
);
let bundle;
let review;
let selected = 'deadline';
let inspection = 'calculation';
let revision = 0;
let basePending = false;

const safe = value => String(value ?? '—').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const stateNames = { supported: 'Supported', contradicted: 'Contradicted', unresolved: 'Unresolved',
  verified: 'Signature verified', rejected: 'Proof rejected', missing: 'Proof missing' };
const labels = { baseline: 'Original notice', amendment: 'Amendment' };
const badge = state => `<span class="badge ${state}"><span aria-hidden="true"></span>${stateNames[state]}</span>`;
const amount = value => {
  const [whole, fraction] = String(value).split('.');
  const negative = whole.startsWith('-');
  const digits = (negative ? whole.slice(1) : whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negative ? '−' : '') + '£' + digits + (fraction ? '.' + fraction : '');
};
const claimValue = (claim, value) => value === null ? 'Unresolved' :
  claim.unit === 'GBP' ? amount(value) : `${value} <small>h</small>`;
const instantDisplay = value => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'UTC', hourCycle: 'h23'
}).format(new Date(value)).replace(',', ' ·') + ' UTC';

function feedback(text, kind = '') {
  nodes.feedback.textContent = text;
  nodes.feedback.className = 'feedback ' + kind;
  nodes.feedback.hidden = !text;
}

function claimCard(claim) {
  return `<article class="claim-card ${claim.id === selected ? 'selected' : ''}" data-state="${claim.state}">
    <button type="button" class="claim-select" data-claim="${claim.id}" aria-pressed="${claim.id === selected}">
      <span class="claim-top"><span>${claim.label}</span>${badge(claim.state)}</span>
      <span class="claim-metric">${claimValue(claim, claim.computed)}</span>
      <span class="claim-caption">${claim.id === 'deadline' ? 'Elapsed between signed deadlines' : 'Difference between signed GBP estimates'}</span>
    </button>
  </article>`;
}

function graphNode(topic, type, title, secondary, state) {
  return `<button type="button" class="graph-node ${state}" data-inspect="${topic}" aria-pressed="${inspection === topic}">
    <span class="node-type"><span></span>${type}</span><strong>${safe(title)}</strong><small>${safe(secondary)}</small>
  </button>`;
}

function drawGraph(claim, animate) {
  const operation = claim.id === 'deadline' ? 'Elapsed hours' : 'GBP difference';
  const sourceNodes = ['baseline', 'amendment'].map(role => {
    const source = review.sources[role];
    return graphNode(role, labels[role], RELEASES[role], stateNames[source.state], source.state);
  }).join('');
  const connection = claim.state === 'unresolved' ? 'inactive' : claim.state;
  nodes.graph.innerHTML = `<header class="panel-head"><div><h3>Dependency graph</h3><p>${claim.label}</p></div>
    <span class="path-key"><i></i> Signed input</span></header>
    <div class="graph-body ${animate ? 'reveal-path' : ''} ${connection}">
      <svg class="connections" viewBox="0 0 600 210" aria-hidden="true" preserveAspectRatio="none">
        <path d="M174 54 C206 54 196 105 226 105" pathLength="1"/>
        <path d="M174 157 C206 157 196 105 226 105" pathLength="1"/>
        <path d="M374 105 H427" pathLength="1"/>
      </svg>
      <div class="graph-group inputs">${sourceNodes}</div>
      <div class="graph-group">${graphNode('calculation', 'Calculation', operation, 'Typed operation', connection)}</div>
      <div class="graph-group">${graphNode('claim', 'Report claim', claim.computed === null ? 'Unresolved' :
        claim.id === 'deadline' ? claim.computed + ' hours' : amount(claim.computed), stateNames[claim.state], claim.state)}</div>
    </div>
    <p class="graph-note">Select a node to inspect its evidence or calculation.</p>`;
}

function calculationDetails(claim) {
  const baseline = review.sources.baseline.evidence;
  const amendment = review.sources.amendment.evidence;
  const date = claim.id === 'deadline';
  const sourceValue = item => item ? date ? instantDisplay(item.deadline) : amount(item.fields.amount) : 'Unavailable';
  return `<h3>${inspection === 'claim' ? 'Report claim' : 'Calculation'}</h3>
    <p class="inspector-subtitle">${date ? 'Amended deadline minus original deadline' : 'Amended estimate minus original estimate'}</p>
    <dl class="details">
      <div><dt>Amendment</dt><dd>${safe(sourceValue(amendment))}</dd></div>
      <div><dt>Original</dt><dd>${safe(sourceValue(baseline))}</dd></div>
      <div class="result-row"><dt>Recomputed</dt><dd>${claimValue(claim, claim.computed)}</dd></div>
    </dl>${claim.reason ? `<p class="reason">${safe(claim.reason)}</p>` : ''}
    <form id="assertion-form" class="assertion">
      <label for="assertion-value">Reported value <span>${claim.unit}</span></label>
      <div><input id="assertion-value" name="value" value="${safe(claim.expected)}" maxlength="36" inputmode="decimal" autocomplete="off">
      <button class="button outline" type="submit">Recompute</button></div>
    </form>`;
}

function sourceDetails(role) {
  const source = review.sources[role];
  const item = source.evidence;
  const body = item ? `<dl class="details source-details">
    <div><dt>Release ID</dt><dd>${item.id}</dd></div>
    <div><dt>Published</dt><dd>${instantDisplay(item.published)}</dd></div>
    <div><dt>Primus capture</dt><dd>${instantDisplay(item.captured)}</dd></div>
    <div><dt>Signed deadline</dt><dd><code>${safe(item.fields.deadline)}</code></dd></div>
    <div><dt>Signed estimate</dt><dd>${safe(amount(item.fields.amount))} ${safe(item.fields.currency)}</dd></div>
  </dl>
  <details class="digest"><summary>Signed proof digest</summary><code>${item.digest}</code></details>
  <a class="source-link" href="${item.source}" target="_blank" rel="noreferrer">Open official release ↗</a>`
    : `<p class="reason">${safe(source.reason)}</p>`;
  return `<h3>${labels[role]}</h3><p class="inspector-subtitle">UK Find a Tender · ClauseLatch evidence archive</p>${badge(source.state)}${body}`;
}

function render(animate = false, restoreFocus) {
  const claim = review.claims.find(item => item.id === selected);
  nodes.claims.innerHTML = review.claims.map(claimCard).join('');
  drawGraph(claim, animate);
  nodes.inspector.innerHTML = `<header class="panel-head inspector-head"><span>Inspector</span>${badge(claim.state)}</header>
    <div class="inspector-body">${inspection === 'baseline' || inspection === 'amendment' ?
      sourceDetails(inspection) : calculationDetails(claim)}</div>`;
  nodes['verify-base'].disabled = basePending || !Object.values(review.sources).every(source => source.state === 'verified');
  nodes.export.disabled = false;
  if (restoreFocus) document.querySelector(restoreFocus)?.focus({ preventScroll: true });
}

function load(value, imported = false) {
  review = recompute(value);
  bundle = value;
  revision++;
  basePending = false;
  nodes['base-feedback'].hidden = true;
  if (imported) feedback('Bundle loaded. Claims were recomputed on this device.');
  render(true);
}

nodes.claims.addEventListener('click', event => {
  const control = event.target.closest('[data-claim]');
  if (!control) return;
  selected = control.dataset.claim;
  inspection = 'calculation';
  render(true, `[data-claim="${selected}"]`);
});
nodes.graph.addEventListener('click', event => {
  const control = event.target.closest('[data-inspect]');
  if (!control) return;
  inspection = control.dataset.inspect;
  render(true, `[data-inspect="${inspection}"]`);
});
nodes.inspector.addEventListener('submit', event => {
  if (event.target.id !== 'assertion-form') return;
  event.preventDefault();
  bundle.claims[selected] = new FormData(event.target).get('value').trim();
  review = recompute(bundle);
  render(true, '#assertion-value');
});
nodes.import.addEventListener('click', () => nodes['bundle-file'].click());
nodes['bundle-file'].addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  const previous = revision;
  try {
    if (file.size > MAX_BUNDLE_BYTES) throw new Error('The evidence bundle exceeds 80 KB.');
    const incoming = parseBundle(await file.text());
    if (previous === revision) load(incoming, true);
  } catch (error) {
    feedback('Import rejected. ' + error.message, 'error');
  } finally {
    event.target.value = '';
  }
});
nodes.export.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2) + '\n'], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'citeoperand-manchester-evidence.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
nodes['verify-base'].addEventListener('click', async () => {
  const current = revision;
  const box = nodes['base-feedback'];
  basePending = true;
  nodes['verify-base'].disabled = true;
  box.className = 'base-feedback';
  box.hidden = false;
  box.textContent = 'Checking both original signatures with the project-operated Base Sepolia verifier…';
  try {
    const result = await verifyOnBase(review.sources);
    if (current !== revision) return;
    box.className = 'base-feedback positive';
    box.innerHTML = `Both signed proofs accepted at block <a target="_blank" rel="noreferrer" href="${BASE_EXPLORER}/block/${result.block}">${result.block}</a>.
      <a target="_blank" rel="noreferrer" href="${BASE_EXPLORER}/address/${BASE_VERIFIER}">Project-operated verifier ↗</a>.
      Calculations were recomputed locally.`;
  } catch (error) {
    if (current !== revision) return;
    box.className = 'base-feedback warning';
    box.textContent = 'Base Sepolia check incomplete. ' + error.message + ' The local report results remain available.';
  } finally {
    if (current === revision) {
      basePending = false;
      nodes['verify-base'].disabled = false;
    }
  }
});

const archive = async id => {
  const response = await fetch('/evidence/' + id + '.primus.json');
  if (!response.ok) throw new Error('The bundled release could not be loaded.');
  return response.json();
};
async function initialize() {
  try {
    const originals = await Promise.allSettled(Object.values(RELEASES).map(archive));
    if (!bundle) load(createBundle(...originals.map(item => item.status === 'fulfilled' ? item.value : null)));
    const link = document.createElement('a');
    link.href = CASE_URL;
    link.rel = 'noreferrer';
    link.target = '_blank';
    link.textContent = 'Official case record ↗';
    document.querySelector('.case-meta').append(link);
  } catch (error) {
    feedback(error.message, 'error');
  }
}

initialize();
