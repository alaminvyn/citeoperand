import './style.css';
import { BASE_EXPLORER, BASE_VERIFIER, verifyOnBase } from './base.js';
import { verifyEvidence } from './proof.js';
import { OPERATIONS, blankClaim, compareReports, downstreamClaims, importReport, newReport, operandText, recomputeReport, selectableFields } from './builder.js';

const get = id => document.getElementById(id);
const nodes = Object.fromEntries(['report-heading', 'report-context', 'case-picker', 'report-title', 'feedback', 'sources',
  'claims', 'graph', 'inspector', 'base-feedback', 'verify-base', 'attach', 'add-claim', 'proof-file', 'bundle-file',
  'import', 'export', 'review-mode', 'save-baseline', 'load-baseline', 'compare', 'baseline-file',
  'baseline-name', 'revision', 'conflicts'].map(id => [id, get(id)]));
const samples = new Map();
let report = newReport();
let review = recomputeReport(report);
let selected = null;
let shown = 'edit';
let basePending = false;
let version = 0;
let reviewer = false;
let baseline = null;
let comparing = false;
let workspaceRequest = 0;

const safe = value => String(value ?? '—').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const labels = { supported: 'Supported', contradicted: 'Contradicted', unresolved: 'Unresolved',
  verified: 'Signature verified', rejected: 'Rejected' };
const badge = state => `<span class="badge ${state}"><span aria-hidden="true"></span>${labels[state]}</span>`;
const shownValue = claim => claim.computed === null ? '—' :
  claim.unit === 'boolean' ? claim.computed : `${claim.computed} ${claim.unit}`;
const displayDate = value => new Date(value).toISOString().replace('T', ' ').replace(/\.\d{3}Z|Z$/, ' UTC');
const sourceName = slot => review.sources[slot]?.evidence?.id ?? slot;
const selectedClaim = () => review.claims.find(claim => claim.id === selected);
const evidenceSources = () => Object.values(review.sources);
const baseReady = () => evidenceSources().length > 0 && evidenceSources().every(source => source.state === 'verified');

function feedback(text, error = false) {
  nodes.feedback.className = 'feedback' + (error ? ' error' : '');
  nodes.feedback.textContent = text;
  nodes.feedback.hidden = !text;
}
function changeReport() {
  version++;
  basePending = false;
  nodes['base-feedback'].hidden = true;
  review = recomputeReport(report);
  if (!selectedClaim()) {
    selected = review.claims[0]?.id ?? null;
    if (shown === 'graph') shown = 'edit';
  }
  render(true);
}
function choose(sample) {
  const draft = samples.get(sample);
  if (!draft) return;
  report = draft;
  selected = null;
  shown = 'edit';
  nodes['report-title'].value = report.title;
  feedback('');
  changeReport();
}
function stateOperation(claim) {
  return claim.reason ? `<p class="explanation ${claim.state}">${safe(claim.reason)}</p>` :
    claim.state === 'contradicted' ? '<p class="explanation contradicted">The reported value differs from the exact result.</p>' : '';
}
function renderSources() {
  const entries = Object.entries(review.sources);
  nodes.sources.innerHTML = entries.length ? entries.map(([slot, source]) =>
    `<div class="library-item ${shown === 'source:' + slot ? 'selected' : ''}">
      <button class="library-select" data-source="${safe(slot)}" type="button" aria-pressed="${shown === 'source:' + slot}">
        <strong>${safe(sourceName(slot))}</strong><small>${safe(source.evidence?.issuer ?? 'Unsupported or invalid proof')}</small>
        ${badge(source.state)}
      </button>
    </div>`).join('') : '<p class="empty-note">Attach an original Primus attestation.</p>';
  nodes.attach.disabled = entries.length >= 12;
  nodes['verify-base'].disabled = basePending || !baseReady();
}
function renderClaims() {
  nodes.claims.innerHTML = review.claims.length ? review.claims.map(claim => `<button class="claim-row ${claim.id === selected ? 'selected' : ''}" type="button"
    data-claim="${claim.id}" aria-pressed="${claim.id === selected}">
      <span><strong>${safe(claim.title || 'Untitled claim')}</strong><small>${safe(OPERATIONS[claim.op])}</small></span>
      ${badge(claim.state)}
    </button>`).join('') : '<p class="empty-note">Add a claim to choose its evidence operands.</p>';
  nodes['add-claim'].disabled = review.claims.length >= 20;
}
function graphNode(kind, heading, value, state, action) {
  const target = action || 'edit';
  return `<button type="button" class="graph-node ${state}" data-inspect="${safe(target)}" aria-pressed="${shown === target}">
    <span class="node-type"><span></span>${safe(kind)}</span><strong>${safe(heading)}</strong><small>${safe(value)}</small></button>`;
}
function graph(animate) {
  const claim = selectedClaim();
  if (!claim) {
    nodes.graph.innerHTML = '<header class="panel-head"><h2>Evidence trail</h2></header><p class="panel-empty">Select or add a claim to see which signed fields it depends on.</p>';
    return;
  }
  const connections = claim.state === 'unresolved' ? 'inactive' : claim.state;
  const inputs = claim.inputs.map(input => {
    const dependency = input.ref;
    if (dependency && Object.hasOwn(dependency, 'claim')) {
      const upstream = review.claims.find(item => item.id === dependency.claim);
      return graphNode('Upstream claim', upstream?.title ?? 'Missing claim', operandText(input),
        input.resolved ? 'verified' : 'unresolved', 'claim:' + dependency.claim);
    }
    if (dependency) return graphNode('Signed field', input.resolved?.field?.name ?? dependency.field,
      operandText(input), input.resolved ? 'verified' : 'unresolved', 'source:' + dependency.evidence);
    return graphNode('Signed input', 'Choose operand', 'Unresolved', 'unresolved', 'edit');
  });
  const single = claim.operands.length === 1;
  nodes.graph.innerHTML = `<header class="panel-head"><div><h2>Evidence trail</h2><p>${safe(claim.title || 'Untitled claim')}</p></div>${badge(claim.state)}</header>
    <div class="graph-body ${connections} ${animate ? 'reveal-path' : ''}">
      <svg class="connections" viewBox="0 0 600 210" aria-hidden="true" preserveAspectRatio="none">
        <path d="${single ? 'M174 105 H226' : 'M174 54 C206 54 196 105 226 105'}" pathLength="1"/>
        ${single ? '' : '<path d="M174 157 C206 157 196 105 226 105" pathLength="1"/>'}
        <path d="M374 105 H427" pathLength="1"/>
      </svg>
      <div class="graph-group inputs">${inputs.join('')}</div>
      <div class="graph-group">${graphNode('Calculation', OPERATIONS[claim.op], 'Typed operation', connections, 'edit')}</div>
      <div class="graph-group">${graphNode('Report claim', shownValue(claim), labels[claim.state], claim.state, 'edit')}</div>
    </div>`;
}

function impact(kind, id) {
  const dependent = downstreamClaims(review.claims, kind, id);
  if (!dependent.length) return '';
  return `<div class="impact"><h3>Downstream impact</h3><ul>${dependent.map(claim =>
    `<li><button type="button" class="button outline compact" data-inspect="claim:${claim.id}">${safe(claim.title)} · ${labels[claim.state]}</button></li>`).join('')}</ul></div>`;
}

function renderRevision() {
  nodes.compare.disabled = !baseline;
  nodes.compare.setAttribute('aria-expanded', String(comparing));
  nodes['baseline-name'].textContent = baseline ? 'Baseline · ' + baseline.title : '';
  nodes.revision.hidden = !comparing;
  if (!comparing) return;
  const changes = compareReports(baseline, report);
  const title = changes.titleChanged ? `<li>Report title: ${safe(baseline.title)} → ${safe(report.title)}</li>` : '';
  const evidence = changes.sourceChanges.map(change =>
    `<li><strong>${safe(change.id)}</strong> · ${safe(change.detail)} (${change.before} → ${change.after})</li>`).join('');
  const claims = changes.claimChanges.map(change => `<li><strong>${safe(change.title)}</strong><ul>${change.changes.map(
    detail => `<li>${safe(detail)}</li>`).join('')}</ul></li>`).join('');
  const details = title + evidence + claims;
  nodes.revision.innerHTML = '<h2>Version changes</h2>' + (details ? `<ul>${details}</ul>` : '<p>No report, evidence or claim changes.</p>');
}

function optionsFor(claim, selectedOperand) {
  const encode = input => JSON.stringify(input);
  const same = input => encode(input) === encode(selectedOperand);
  let matched = !selectedOperand;
  const option = (input, label) => {
    const selected = same(input);
    matched ||= selected;
    return `<option value="${safe(encode(input))}" ${selected ? 'selected' : ''}>${safe(label)}</option>`;
  };
  let options = '<option value="">Choose an authenticated field or a claim</option>';
  for (const [slot, source] of Object.entries(review.sources)) {
    if (source.state !== 'verified') continue;
    options += `<optgroup label="${safe(sourceName(slot))}">${selectableFields(source.evidence).map(field =>
      option({ evidence: slot, field: field.key }, field.name + ' · ' + field.unit)).join('')}</optgroup>`;
  }
  const others = report.claims.filter(other => other.id !== claim.id);
  if (others.length) options += `<optgroup label="Other claims">${others.map(other =>
    option({ claim: other.id }, other.title || 'Untitled claim')).join('')}</optgroup>`;
  if (!matched) options += `<option value="${safe(encode(selectedOperand))}" selected>Existing reference · Unavailable</option>`;
  return options;
}

function editor(claim) {
  if (!claim) return '<div class="inspector-body"><h3>Claim inspector</h3><p class="empty-note">Select a claim or an evidence record to inspect it.</p></div>';
  const operands = [0, 1].map(index =>
    `<label class="builder-label" ${index === 1 && claim.op === 'value' ? 'hidden' : ''} data-operand-row="${index}">
      Operand ${index + 1}<select name="operand${index}">${optionsFor(claim, claim.operands[index])}</select></label>`).join('');
  const breakdown = claim.inputs.map((input, index) =>
    `<div><dt>Operand ${index + 1}</dt><dd>${safe(operandText(input))}</dd></div>`).join('');
  return `<header class="panel-head"><div><h2>Claim inspector</h2><p>${safe(claim.title || 'Untitled claim')}</p></div>${badge(claim.state)}</header>
    <div class="inspector-body editor-grid">
      ${reviewer ? '<p class="panel-note">Reviewing the original evidence and the author’s reported value.</p>' : `<form id="claim-form" class="builder-form">
        <label class="builder-label">Claim title<input name="title" value="${safe(claim.title)}" maxlength="100"></label>
        <label class="builder-label">Operation<select name="operation">${Object.entries(OPERATIONS).map(([id, name]) =>
          `<option value="${id}" ${id === claim.op ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
        ${operands}
        <label class="builder-label">Reported value<input name="expected" value="${safe(claim.expected)}" maxlength="100"
          placeholder="Exact decimal, fraction, true or false"></label>
        <div class="form-actions"><button type="submit" class="button primary">Recompute claim</button>
        <button type="button" class="button text-button" data-remove-claim>Remove claim</button></div>
      </form>`}
      <div class="breakdown"><h3>Calculation breakdown</h3><dl class="details">
        ${breakdown}<div><dt>Operation</dt><dd>${safe(OPERATIONS[claim.op])}</dd></div>
        <div><dt>Reported</dt><dd>${safe(claim.expected || '—')}</dd></div>
        <div class="result-row"><dt>Exact result</dt><dd>${safe(shownValue(claim))}</dd></div>
      </dl>${stateOperation(claim)}${impact('claim', claim.id)}</div>
    </div>`;
}

function sourceInspector(slot) {
  const source = review.sources[slot];
  if (!source) return editor(selectedClaim());
  const evidence = source.evidence;
  const detail = evidence ? `<dl class="details source-details">
    <div><dt>Source</dt><dd>${safe(evidence.issuer)}</dd></div>
    ${evidence.archive ? `<div><dt>Historical archive</dt><dd>${safe(evidence.archive)}</dd></div>` : ''}
    ${evidence.published ? `<div><dt>Published</dt><dd>${safe(displayDate(evidence.published))}</dd></div>` : ''}
    <div><dt>Primus capture</dt><dd>${safe(displayDate(evidence.captured))}</dd></div>
  </dl>
  <div class="signed-fields">${selectableFields(evidence).map(field => `<div><strong>${safe(field.name)}</strong>
    <span>${safe(field.raw)} <small>${safe(field.unit === 'instant' ? '' : field.unit)}</small></span></div>`).join('')}</div>
  <details class="digest"><summary>Proof digest</summary><code>${evidence.digest}</code></details>
  <a class="source-link" target="_blank" rel="noreferrer" href="${safe(evidence.source)}">Open source citation ↗</a>`
    : `<p class="explanation unresolved">${safe(source.reason)}</p>`;
  return `<header class="panel-head"><div><h2>Source inspector</h2><p>${safe(sourceName(slot))}</p></div>${badge(source.state)}</header>
    <div class="inspector-body">${detail}${impact('evidence', slot)}
      <div class="form-actions"><button type="button" class="button outline" data-inspect="edit">Back to claim</button>
      ${reviewer ? '' : `<button type="button" class="button text-button" data-remove-source="${safe(slot)}">Remove proof</button>`}</div>
    </div>`;
}

function render(animate = false) {
  const contexts = { manchester: 'Historical test fixture · Archived by ClauseLatch · UK Find a Tender',
    kraken: 'Historical test fixture · Archived by RouteWitness · Kraken XBT/USDT' };
  nodes['report-heading'].textContent = report.title === 'Untitled report' && !review.claims.length && !evidenceSources().length ? 'Report workspace' : report.title || 'Untitled report';
  nodes['report-context'].textContent = contexts[nodes['case-picker'].value] ?? 'Build and independently check report claims from their original signed evidence.';
  renderSources();
  renderClaims();
  graph(animate);
  nodes.inspector.innerHTML = shown.startsWith('source:') ? sourceInspector(shown.slice(7)) : editor(selectedClaim());
  nodes['report-title'].readOnly = reviewer;
  nodes['add-claim'].hidden = reviewer;
  nodes.attach.hidden = reviewer;
  get('new-report').hidden = reviewer;
  nodes['review-mode'].setAttribute('aria-pressed', String(reviewer));
  nodes['review-mode'].textContent = reviewer ? 'Exit reviewer mode' : 'Reviewer mode';
  nodes.conflicts.hidden = review.conflicts.length === 0;
  nodes.conflicts.innerHTML = review.conflicts.length ? `<h2>Evidence conflicts</h2><ul>${review.conflicts.map(item =>
    `<li>${safe(item.left)} and ${safe(item.right)} are signed copies of the same release and disagree on ${safe(item.fields.join(', '))}. Their dependent claims are unresolved.</li>`).join('')}</ul>` : '';
  renderRevision();
  nodes.export.disabled = false;
}

function inspect(target) {
  if (target.startsWith('claim:')) {
    const id = target.slice(6);
    if (review.claims.some(claim => claim.id === id)) selected = id;
    shown = 'edit';
  } else shown = target;
  render(true);
  nodes.inspector.querySelector('h2, h3')?.setAttribute('tabindex', '-1');
  nodes.inspector.querySelector('h2, h3')?.focus({ preventScroll: true });
}
const listen = (node, selector, action) => node.addEventListener('click', event => {
  const control = event.target.closest(selector);
  if (control) action(control);
});
listen(nodes.sources, '[data-source]', control => inspect('source:' + control.dataset.source));
listen(nodes.claims, '[data-claim]', control => {
  selected = control.dataset.claim;
  shown = 'edit';
  render(true);
  nodes.claims.querySelector(`[data-claim="${selected}"]`)?.focus({ preventScroll: true });
});
listen(nodes.graph, '[data-inspect]', control => inspect(control.dataset.inspect));
listen(nodes.inspector, '[data-inspect]', control => inspect(control.dataset.inspect));
listen(nodes.inspector, '[data-remove-claim]', () => {
  report.claims = report.claims.filter(claim => claim.id !== selected);
  shown = 'edit';
  changeReport();
});
listen(nodes.inspector, '[data-remove-source]', control => {
  delete report.evidence[control.dataset.removeSource];
  shown = 'edit';
  changeReport();
  feedback('Proof removed. Claims that reference it remain in the report.');
});
nodes['add-claim'].addEventListener('click', () => {
  let suffix = report.claims.length + 1;
  while (report.claims.some(claim => claim.id === 'claim-' + suffix)) suffix++;
  selected = 'claim-' + suffix;
  report.claims.push(blankClaim(selected));
  shown = 'edit';
  changeReport();
  nodes.inspector.querySelector('input[name=title]')?.focus();
});
nodes.inspector.addEventListener('change', event => {
  if (event.target.name === 'operation') nodes.inspector.querySelector('[data-operand-row="1"]').hidden = event.target.value === 'value';
});
nodes.inspector.addEventListener('submit', event => {
  if (event.target.id !== 'claim-form') return;
  event.preventDefault();
  const values = new FormData(event.target);
  const operand = index => JSON.parse(values.get('operand' + index) || 'null');
  const claim = report.claims.find(item => item.id === selected);
  claim.title = values.get('title').trim();
  claim.op = values.get('operation');
  claim.operands = claim.op === 'value' ? [operand(0)] : [operand(0), operand(1)];
  claim.expected = values.get('expected').trim();
  changeReport();
  nodes.inspector.querySelector('button[type=submit]')?.focus({ preventScroll: true });
});
nodes['case-picker'].addEventListener('change', async event => {
  const id = event.target.value;
  const request = ++workspaceRequest;
  if (!samples.has(id)) {
    try {
      const response = await fetch('/evidence/citeoperand-' + id + '-report.json');
      if (!response.ok) throw new Error('This fixture is unavailable.');
      const fixture = importReport(await response.text());
      if (request !== workspaceRequest) return;
      samples.set(id, fixture);
    } catch (error) {
      if (request !== workspaceRequest) return;
      event.target.value = [...samples].find(([, draft]) => draft === report)?.[0] ?? 'workspace';
      feedback('Could not load the fixture. ' + error.message, true);
      return;
    }
  }
  choose(id);
});
let draftNumber = 0;
get('new-report').addEventListener('click', () => {
  workspaceRequest++;
  const id = 'draft-' + ++draftNumber;
  const title = 'Untitled report ' + draftNumber;
  samples.set(id, newReport(title));
  nodes['case-picker'].add(new Option(title, id));
  nodes['case-picker'].value = id;
  choose(id);
  nodes['report-title'].focus();
});
nodes['report-title'].addEventListener('input', event => {
  report.title = event.target.value;
  if (nodes['case-picker'].value === 'workspace' || nodes['case-picker'].value.startsWith('draft-')) nodes['case-picker'].selectedOptions[0].text = report.title || 'Untitled report';
  nodes['report-heading'].textContent = report.title || 'Untitled report';
  renderRevision();
});

async function fileText(file, max) {
  if (!file || file.size > max) throw new Error('File is missing or exceeds the import limit.');
  return file.text();
}
nodes['review-mode'].addEventListener('click', () => {
  reviewer = !reviewer;
  changeReport();
  feedback(reviewer ? 'Reviewer mode recomputed this report. Editing controls are locked.' : '');
});
nodes['save-baseline'].addEventListener('click', () => {
  baseline = structuredClone(report);
  renderRevision();
  feedback('Baseline captured for this browser tab. Export the report to keep a portable copy.');
});
nodes['load-baseline'].addEventListener('click', () => nodes['baseline-file'].click());
nodes['baseline-file'].addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    baseline = importReport(await fileText(file, 320000));
    comparing = true;
    renderRevision();
    feedback('Baseline imported and independently recomputed.');
  } catch (error) { feedback('Baseline rejected. ' + error.message, true); }
  finally { event.target.value = ''; }
});
nodes.compare.addEventListener('click', () => {
  comparing = !comparing;
  renderRevision();
});
nodes.import.addEventListener('click', () => nodes['bundle-file'].click());
nodes.attach.addEventListener('click', () => nodes['proof-file'].click());
nodes['bundle-file'].addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const incoming = importReport(await fileText(file, 320000));
    workspaceRequest++;
    samples.set('custom', incoming);
    nodes['case-picker'].querySelector('[value="custom"]').hidden = false;
    nodes['case-picker'].value = 'custom';
    choose('custom');
    feedback('Report imported and recomputed from its original proof envelopes.');
  } catch (error) { feedback('Import rejected. ' + error.message, true); }
  finally { event.target.value = ''; }
});
nodes['proof-file'].addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  const draft = report;
  try {
    if (Object.keys(draft.evidence).length >= 12) throw new Error('A report supports up to 12 proof envelopes.');
    const proof = JSON.parse(await fileText(file, 32000));
    const verified = verifyEvidence(proof);
    if (report !== draft) return;
    if (evidenceSources().some(source => source.evidence?.digest === verified.digest)) throw new Error('This signed proof is already attached.');
    let ordinal = 1;
    while (Object.hasOwn(report.evidence, 'proof-' + ordinal)) ordinal++;
    const slot = 'proof-' + ordinal;
    report.evidence[slot] = proof;
    shown = 'source:' + slot;
    changeReport();
    feedback('Original Primus proof authenticated and attached.');
  } catch (error) { feedback('Proof rejected. ' + error.message, true); }
  finally { event.target.value = ''; }
});
nodes.export.addEventListener('click', () => {
  const body = JSON.stringify(report, null, 2) + '\n';
  if (new TextEncoder().encode(body).byteLength > 320000) {
    feedback('This report exceeds the portable 320 KB limit. Remove unused proofs.', true);
    return;
  }
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'citeoperand-report.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
nodes['verify-base'].addEventListener('click', async () => {
  const current = version;
  const box = nodes['base-feedback'];
  basePending = true;
  nodes['verify-base'].disabled = true;
  box.className = 'base-feedback';
  box.hidden = false;
  box.textContent = 'Checking original signatures with the project-operated verifier…';
  try {
    const result = await verifyOnBase(review.sources);
    if (current !== version) return;
    box.className = 'base-feedback positive';
    box.innerHTML = `${result.proofs.length} proof(s) accepted at <a target="_blank" rel="noreferrer" href="${BASE_EXPLORER}/block/${result.block}">block ${result.block}</a>.
      <a target="_blank" rel="noreferrer" href="${BASE_EXPLORER}/address/${BASE_VERIFIER}">Project-operated verifier ↗</a>. Calculations stay local.`;
  } catch (error) {
    if (current !== version) return;
    box.className = 'base-feedback warning';
    box.textContent = 'Base Sepolia check incomplete. ' + error.message + ' The local report remains available.';
  } finally {
    if (current === version) {
      basePending = false;
      nodes['verify-base'].disabled = !baseReady();
    }
  }
});

samples.set('workspace', report);
choose('workspace');
