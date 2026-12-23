import { canonical, exactKeys, normalizeInstant, requireThat, verifyEvidence } from './proof.js';
import { parseBundle as parseLegacy, SCHEMA as LEGACY } from './report.js';

export const BUILDER_SCHEMA = 'citeoperand.report.v2';
export const MAX_REPORT_BYTES = 320000;
export const OPERATIONS = Object.freeze({
  value: 'Signed value', add: 'Add', subtract: 'Subtract', multiply: 'Multiply',
  divide: 'Divide', elapsed: 'Elapsed hours', change: 'Percentage change',
  greater: 'Greater than', equal: 'Equal to'
});

const key = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(value);
const text = (value, limit) => typeof value === 'string' && value.length <= limit;
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const ref = (evidence, field) => ({ evidence, field });
export const derived = claim => ({ claim });
export const blankClaim = id => ({ id, title: 'Untitled claim', op: 'value', operands: [null], expected: '' });

export function newReport(title = 'Untitled report') {
  return { schema: BUILDER_SCHEMA, title, evidence: {}, claims: [] };
}

function validateOperand(input) {
  return input === null || (exactKeys(input, ['claim']) && key(input.claim)) ||
    (exactKeys(input, ['evidence', 'field']) && key(input.evidence) &&
      typeof input.field === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(input.field));
}

function validate(report) {
  requireThat(exactKeys(report, ['schema', 'title', 'evidence', 'claims']) && report.schema === BUILDER_SCHEMA &&
    text(report.title, 120) && plain(report.evidence) && Array.isArray(report.claims) &&
    report.claims.length <= 20 && Object.keys(report.evidence).length <= 12, 'Unsupported report structure or size.');
  requireThat(Object.keys(report.evidence).every(key), 'Invalid evidence slot identifier.');
  const ids = new Set();
  for (const claim of report.claims) {
    requireThat(exactKeys(claim, ['id', 'title', 'op', 'operands', 'expected']) && key(claim.id) &&
      !ids.has(claim.id) && text(claim.title, 100) && Object.hasOwn(OPERATIONS, claim.op) &&
      Array.isArray(claim.operands) && claim.operands.length === (claim.op === 'value' ? 1 : 2) &&
      claim.operands.every(validateOperand) && text(claim.expected, 100), 'Malformed or duplicate report claim.');
    ids.add(claim.id);
  }
}

export function manchester(baseline, amendment, expected = { deadline: '503', estimate: '0' }) {
  return {
    ...newReport('Manchester tender amendment'), evidence: { baseline, amendment },
    claims: [
      { id: 'deadline', title: 'Deadline extension', op: 'elapsed', operands: [ref('amendment', 'deadline'), ref('baseline', 'deadline')], expected: expected.deadline },
      { id: 'estimate', title: 'Change in estimated value', op: 'subtract', operands: [ref('amendment', 'amount'), ref('baseline', 'amount')], expected: expected.estimate }
    ]
  };
}

export function kraken(book) {
  return {
    ...newReport('Kraken liquidity snapshot'), evidence: { 'order-book': book },
    claims: [
      { id: 'spread', title: 'Best bid–ask spread', op: 'subtract', operands: [ref('order-book', 'asks_0_price'), ref('order-book', 'bids_0_price')], expected: '0.10' },
      { id: 'ask-notional', title: 'Best ask level notional', op: 'multiply', operands: [ref('order-book', 'asks_0_price'), ref('order-book', 'asks_0_quantity')], expected: '292.7495' },
      { id: 'crossed', title: 'Best bid exceeds best ask', op: 'greater', operands: [ref('order-book', 'bids_0_price'), ref('order-book', 'asks_0_price')], expected: 'false' }
    ]
  };
}

export function importReport(source) {
  requireThat(typeof source === 'string' && new TextEncoder().encode(source).byteLength <= MAX_REPORT_BYTES, 'Report exceeds 320 KB.');
  const report = JSON.parse(source);
  if (report?.schema === LEGACY) {
    const old = parseLegacy(source);
    return manchester(old.proofs.baseline, old.proofs.amendment, old.claims);
  }
  validate(report);
  return report;
}

const abs = n => n < 0n ? -n : n;
function rational(n, d = 1n) {
  requireThat(d !== 0n, 'Division by zero.');
  requireThat(abs(n).toString().length <= 120 && abs(d).toString().length <= 120, 'Calculation exceeds the supported exact range.');
  let a = abs(n);
  let b = abs(d);
  while (b) [a, b] = [b, a % b];
  return { n: d < 0n ? -n / a : n / a, d: abs(d) / a };
}

function number(value) {
  requireThat(typeof value === 'string' && /^-?(?:0|[1-9]\d{0,47})(?:\.\d{1,24}|\/[1-9]\d{0,47})?$/.test(value),
    'Enter an exact decimal or fraction, such as 0.1 or 1/3.');
  if (value.includes('/')) {
    const [n, d] = value.split('/').map(BigInt);
    return rational(n, d);
  }
  const [whole, fraction = ''] = value.split('.');
  return rational(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
}

function display(value) {
  if (typeof value === 'boolean') return String(value);
  let rest = value.d;
  for (const factor of [2n, 5n]) while (rest % factor === 0n) rest /= factor;
  if (rest !== 1n) return `${value.n}/${value.d}`;
  let remainder = abs(value.n) % value.d;
  const whole = (value.n < 0n ? '-' : '') + abs(value.n) / value.d;
  if (!remainder) return whole;
  let digits = '';
  while (remainder) {
    remainder *= 10n;
    digits += remainder / value.d;
    remainder %= value.d;
    if (digits.length > 24) return `${value.n}/${value.d}`;
  }
  return whole + '.' + digits;
}

const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => rational(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => rational(a.n * b.n, a.d * b.d);
const div = (a, b) => rational(a.n * b.d, a.d * b.n);

export function selectableFields(evidence) {
  if (evidence.domain === 'procurement') return [
    { key: 'deadline', name: 'Submission deadline', raw: evidence.fields.deadline, unit: 'instant', metric: 'deadline' },
    { key: 'amount', name: 'Estimated value', raw: evidence.fields.amount, unit: evidence.fields.currency, metric: 'estimate' },
    { key: 'published', name: 'Publication time', raw: evidence.fields.published, unit: 'instant', metric: 'publication' }
  ];
  return Object.entries(evidence.fields).map(([key, raw]) => {
    const [side, level, field] = key.split('_');
    const metric = field === 'levelTime' ? 'level-time' : field;
    return { key, name: `${side === 'bids' ? 'Bid' : 'Ask'} ${Number(level) + 1} ${field === 'levelTime' ? 'time' : field}`,
      raw, unit: { price: 'USDT/BTC', quantity: 'BTC', levelTime: 'instant' }[field], metric };
  });
}

function readField(item, fieldKey) {
  const field = selectableFields(item).find(candidate => candidate.key === fieldKey);
  requireThat(field, 'This field is missing or has no supported numerical type.');
  let value;
  if (field.unit === 'instant') {
    const ms = item.domain === 'market' ? Number(field.raw) * 1000 : Date.parse(normalizeInstant(field.raw));
    requireThat(Number.isSafeInteger(ms), 'Invalid signed timestamp.');
    value = rational(BigInt(ms));
  } else {
    value = number(field.raw);
  }
  return { value, unit: field.unit, metric: field.metric, domain: item.domain, context: item.context,
    proofIds: [item.digest], role: item.role, published: item.published, field, evidence: item };
}

export function findEvidenceConflicts(sources) {
  const slots = Object.entries(sources).filter(([, source]) => source.state === 'verified' && source.evidence.domain === 'procurement');
  const conflicts = [];
  for (const [index, [left, a]] of slots.entries()) {
    for (const [right, b] of slots.slice(index + 1)) {
      if (a.evidence.source !== b.evidence.source) continue;
      const fields = Object.keys(a.evidence.fields).filter(field => {
        const first = a.evidence.fields[field];
        const second = b.evidence.fields[field];
        if (second === undefined) return false;
        if (['deadline', 'published'].includes(field)) return normalizeInstant(first) !== normalizeInstant(second);
        if (field === 'amount' && /^\d+(?:\.\d+)?$/.test(first) && /^\d+(?:\.\d+)?$/.test(second)) {
          return first.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') !== second.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
        }
        return first !== second;
      });
      if (fields.length) conflicts.push({ left, right, fields });
    }
  }
  return conflicts;
}

export function downstreamClaims(claims, kind, id) {
  const found = new Set();
  const pending = [{ kind, id }];
  for (const next of pending) {
    for (const claim of claims) {
      if (found.has(claim.id) || (kind === 'claim' && claim.id === id)) continue;
      if (!claim.operands.some(input => input?.[next.kind] === next.id)) continue;
      found.add(claim.id);
      pending.push({ kind: 'claim', id: claim.id });
    }
  }
  return claims.filter(claim => found.has(claim.id));
}

export function compareReports(before, after) {
  const earlier = recomputeReport(before);
  const current = recomputeReport(after);
  const oldClaims = new Map(earlier.claims.map(claim => [claim.id, claim]));
  const newClaims = new Map(current.claims.map(claim => [claim.id, claim]));
  const sourceChanges = [...new Set([...Object.keys(before.evidence), ...Object.keys(after.evidence)])].flatMap(id => {
    const a = earlier.sources[id];
    const b = current.sources[id];
    if (canonical(before.evidence[id]) === canonical(after.evidence[id])) return [];
    return [{ id, detail: !a ? 'Proof added' : !b ? 'Proof removed' : 'Proof envelope replaced',
      before: a?.state ?? 'absent', after: b?.state ?? 'absent' }];
  });
  const claimChanges = [...new Set([...oldClaims.keys(), ...newClaims.keys()])].flatMap(id => {
    const a = oldClaims.get(id);
    const b = newClaims.get(id);
    const changes = [];
    if (!a || !b) changes.push(a ? 'Claim removed' : 'Claim added');
    else {
      if (a.title !== b.title) changes.push('Title changed');
      if (a.expected !== b.expected) changes.push(`Reported value: ${a.expected || 'blank'} → ${b.expected || 'blank'}`);
      if (a.op !== b.op) changes.push(`Operation: ${OPERATIONS[a.op]} → ${OPERATIONS[b.op]}`);
      if (canonical(a.operands) !== canonical(b.operands)) changes.push('Operand references changed');
      if (a.unit !== b.unit || a.computed !== b.computed) {
        const result = claim => claim.computed === null ? '—' : [claim.computed, claim.unit === 'boolean' ? '' : claim.unit].filter(Boolean).join(' ');
        changes.push(`Exact result: ${result(a)} → ${result(b)}`);
      }
      if (a.state !== b.state) changes.push(`Verification: ${a.state} → ${b.state}`);
      if (b.reason && a.reason !== b.reason) changes.push(b.reason);
    }
    return changes.length ? [{ id, title: (b ?? a).title, changes }] : [];
  });
  return { sourceChanges, claimChanges, titleChanged: before.title !== after.title };
}

function calculate(op, [a, b]) {
  if (op === 'value') {
    requireThat(a.unit !== 'instant', 'Use elapsed hours or a comparison for an instant.');
    return a;
  }
  requireThat(a.domain === b.domain && a.context === b.context,
    'Operands belong to different procurements or signed market snapshots.');
  const proofIds = [...new Set([...a.proofIds, ...b.proofIds])];
  const merged = { ...a, proofIds, role: a.role === b.role ? a.role : undefined, evidence: undefined, field: undefined };
  const compatible = a.unit === b.unit && a.metric === b.metric;
  if (['greater', 'equal'].includes(op)) {
    requireThat(compatible, 'Comparisons require compatible signed quantities.');
    return { ...merged, unit: 'boolean', metric: 'comparison', value: op === 'greater' ?
      (typeof a.value === 'boolean' ? Number(a.value) > Number(b.value) : sub(a.value, b.value).n > 0n) :
      (typeof a.value === 'boolean' ? a.value === b.value : sub(a.value, b.value).n === 0n) };
  }
  requireThat(a.unit !== 'boolean' && b.unit !== 'boolean', 'A boolean cannot enter numerical arithmetic.');
  if (a.domain === 'procurement' && proofIds.length > 1 && ['add', 'multiply', 'divide'].includes(op)) {
    throw new Error('Adding, multiplying or dividing distinct procurement releases would combine different snapshots.');
  }
  if (a.domain === 'procurement' && proofIds.length > 1 && ['subtract', 'elapsed', 'change'].includes(op)) {
    requireThat(a.role === 'amendment' && b.role === 'baseline' && a.published > b.published,
      'Compare the later published amendment against the earlier baseline.');
  }
  if (op === 'elapsed') {
    requireThat(compatible && a.unit === 'instant', 'Elapsed time requires two compatible signed instants.');
    return { ...merged, value: div(sub(a.value, b.value), rational(3600000n)), unit: 'hours', metric: a.metric + '-elapsed' };
  }
  requireThat(a.unit !== 'instant' && b.unit !== 'instant', 'Use elapsed hours or a comparison for signed instants.');
  if (op === 'multiply') {
    requireThat(a.domain === 'market' && new Set([a.unit, b.unit]).size === 2 &&
      [a.unit, b.unit].includes('BTC') && [a.unit, b.unit].includes('USDT/BTC'),
    'Multiplication requires price × quantity from the same signed market snapshot.');
    return { ...merged, value: mul(a.value, b.value), unit: 'USDT', metric: 'notional' };
  }
  requireThat(compatible, 'Operands have different units, currencies or field meanings.');
  if (op === 'add') return { ...merged, value: add(a.value, b.value) };
  if (op === 'subtract') return { ...merged, value: sub(a.value, b.value) };
  if (op === 'divide') return { ...merged, value: div(a.value, b.value), unit: 'ratio', metric: a.metric + '-ratio' };
  requireThat(b.value.n > 0n, 'Percentage change requires a positive reference value.');
  return { ...merged, value: mul(div(sub(a.value, b.value), b.value), rational(100n)), unit: '%', metric: a.metric + '-change' };
}

export function recomputeReport(report) {
  validate(report);
  const sources = Object.fromEntries(Object.entries(report.evidence).map(([slot, proof]) => {
    try { return [slot, { state: 'verified', evidence: verifyEvidence(proof) }]; }
    catch (error) { return [slot, { state: 'rejected', reason: error.message }]; }
  }));
  const conflicts = findEvidenceConflicts(sources);
  const conflicted = new Map(conflicts.flatMap(({ left, right, fields }) => [[left, fields], [right, fields]]));
  const cache = new Map();
  const visiting = new Set();
  const byId = new Map(report.claims.map(claim => [claim.id, claim]));
  function visit(id) {
    requireThat(byId.has(id), 'A referenced claim is missing.');
    requireThat(!visiting.has(id), 'Cyclic claim dependency.');
    if (cache.has(id)) return cache.get(id);
    const claim = byId.get(id);
    const output = { ...claim, state: 'unresolved', inputs: [], computed: null };
    visiting.add(id);
    try {
      const operands = claim.operands.map(input => {
        if (input === null) return { reason: 'Select a signed field or a supported upstream claim.' };
        try {
          if (Object.hasOwn(input, 'claim')) {
            const parent = visit(input.claim);
            requireThat(parent.state === 'supported', `Upstream claim “${parent.title}” is ${parent.state}.${parent.reason ? ' ' + parent.reason.slice(0, 180) : ''}`);
            return { ref: input, resolved: parent.typed };
          }
          const source = Object.hasOwn(sources, input.evidence) ? sources[input.evidence] : undefined;
          requireThat(source?.state === 'verified', source?.reason ?? 'Referenced evidence is missing.');
          const disputes = conflicted.get(input.evidence);
          requireThat(!disputes, 'Authenticated copies of this release disagree on ' + disputes?.join(', ') + '. Resolve the evidence conflict before using this release.');
          return { ref: input, resolved: readField(source.evidence, input.field) };
        } catch (error) { return { ref: input, reason: error.message }; }
      });
      output.inputs = operands;
      const unavailable = operands.find(input => input.reason);
      requireThat(!unavailable, unavailable?.reason);
      output.typed = calculate(claim.op, operands.map(input => input.resolved));
      output.computed = display(output.typed.value);
      output.unit = output.typed.unit;
      const expected = claim.expected.trim();
      requireThat(expected, 'Enter the reported value to check the claim.');
      if (output.unit === 'boolean') {
        requireThat(expected === 'true' || expected === 'false', 'A comparison expects true or false.');
        output.state = String(output.typed.value) === expected ? 'supported' : 'contradicted';
      } else {
        output.state = sub(output.typed.value, number(expected)).n === 0n ? 'supported' : 'contradicted';
      }
    } catch (error) { output.reason = error.message; }
    finally { visiting.delete(id); }
    cache.set(id, output);
    return output;
  }
  return { sources, conflicts, claims: report.claims.map(claim => visit(claim.id)) };
}

export function operandText(input) {
  if (!input.resolved) return 'Unresolved input';
  const { field, value, unit } = input.resolved;
  if (field?.unit === 'instant') return new Date(Number(value.n)).toISOString();
  if (field) return field.raw + (unit === 'boolean' ? '' : ' ' + unit);
  return display(value) + (unit === 'boolean' ? '' : ' ' + unit);
}
