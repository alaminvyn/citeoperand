import { exactKeys, requireThat, verifyProof } from './proof.js';

export const SCHEMA = 'citeoperand.bundle.v1';
export const MAX_BUNDLE_BYTES = 80000;
export const CLAIMS = Object.freeze([
  Object.freeze({ id: 'deadline', label: 'Deadline extension', operation: 'elapsed-hours', input: 'deadline', unit: 'hours' }),
  Object.freeze({ id: 'estimate', label: 'Change in estimated value', operation: 'money-delta', input: 'amount', unit: 'GBP' })
]);

const decimalPattern = /^-?(?:0|[1-9]\d{0,24})(?:\.\d{1,8})?$/;
const SCALE = 100000000n;

function decimal(value) {
  requireThat(typeof value === 'string' && decimalPattern.test(value), 'Enter an exact decimal with up to eight fractional digits.');
  const negative = value.startsWith('-');
  const [integer, fraction = ''] = (negative ? value.slice(1) : value).split('.');
  const scaled = BigInt(integer) * SCALE + BigInt(fraction.padEnd(8, '0'));
  return negative ? -scaled : scaled;
}

function decimalText(value) {
  const sign = value < 0 ? '-' : '';
  const magnitude = value < 0 ? -value : value;
  const fraction = (magnitude % SCALE).toString().padStart(8, '0').replace(/0+$/, '');
  return sign + (magnitude / SCALE).toString() + (fraction ? '.' + fraction : '');
}

export function parseBundle(text) {
  requireThat(typeof text === 'string' && new TextEncoder().encode(text).byteLength <= MAX_BUNDLE_BYTES, 'The evidence bundle exceeds 80 KB.');
  const value = JSON.parse(text);
  validateBundle(value);
  return value;
}

function validateBundle(bundle) {
  requireThat(exactKeys(bundle, ['schema', 'case', 'claims', 'proofs']) &&
    bundle.schema === SCHEMA && bundle.case === 'manchester-tender-2026', 'Unsupported CiteOperand report or schema.');
  requireThat(exactKeys(bundle.claims, ['deadline', 'estimate']) && exactKeys(bundle.proofs, ['baseline', 'amendment']),
    'The bundle must define both claims and both source slots.');
  for (const { id } of CLAIMS) {
    requireThat(typeof bundle.claims[id] === 'string' && bundle.claims[id].length <= 36,
      'A reported claim is missing or too long.');
  }
}

function comparePair(before, after) {
  const fields = ['ocid', 'buyer', 'tenderId'];
  requireThat(fields.every(key => before.fields[key] === after.fields[key]), 'The signed procurement identities do not match.');
  requireThat(before.role === 'baseline' && after.role === 'amendment' && before.id !== after.id &&
    Date.parse(before.published) < Date.parse(after.published), 'The signed release roles or publication order do not match.');
}

function calculate(claim, before, after) {
  comparePair(before, after);
  switch (claim.operation) {
    case 'elapsed-hours': {
      const difference = BigInt(Date.parse(after.deadline)) - BigInt(Date.parse(before.deadline));
      requireThat(difference % 3600000n === 0n, 'Elapsed time is not an exact number of hours under this report policy.');
      return (difference / 3600000n).toString();
    }
    case 'money-delta': {
      requireThat(before.fields.currency === 'GBP' && after.fields.currency === 'GBP', 'Both signed estimates must use GBP.');
      return decimalText(decimal(after.fields.amount) - decimal(before.fields.amount));
    }
    default:
      throw new Error('Unsupported calculation.');
  }
}

export function recompute(bundle) {
  validateBundle(bundle);
  const sources = {};
  for (const role of ['baseline', 'amendment']) {
    try {
      requireThat(bundle.proofs[role] !== null, 'Original Primus evidence is missing.');
      sources[role] = { state: 'verified', evidence: verifyProof(bundle.proofs[role], role) };
    } catch (error) {
      sources[role] = { state: bundle.proofs[role] === null ? 'missing' : 'rejected', reason: error.message };
    }
  }
  const claims = CLAIMS.map(claim => {
    const expected = bundle.claims[claim.id];
    const inputs = ['baseline', 'amendment'].map(role => ({
      role, field: claim.input, value: sources[role].evidence?.fields[claim.input] ?? null,
      digest: sources[role].evidence?.digest ?? null,
      condition: sources[role].state
    }));
    const result = { ...claim, expected, inputs, computed: null, state: 'unresolved' };
    if (inputs.some(input => input.condition !== 'verified')) {
      return { ...result, reason: 'Both original Primus proofs must pass verification.' };
    }
    try {
      const computed = calculate(claim, sources.baseline.evidence, sources.amendment.evidence);
      result.computed = computed;
      result.state = decimal(expected) === decimal(computed) ? 'supported' : 'contradicted';
      return result;
    } catch (error) {
      return { ...result, reason: error.message };
    }
  });
  return { sources, claims };
}

export function createBundle(baseline, amendment) {
  return { schema: SCHEMA, case: 'manchester-tender-2026',
    claims: { deadline: '503', estimate: '0' }, proofs: { baseline, amendment } };
}
