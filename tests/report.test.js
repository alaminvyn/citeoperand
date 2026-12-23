import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { normalizeInstant } from '../src/proof.js';
import { createBundle, parseBundle, recompute } from '../src/report.js';

const fixture = id => readFile(new URL('../public/evidence/' + id + '.primus.json', import.meta.url), 'utf8').then(JSON.parse);
const baseline = await fixture('009845-2026');
const amendment = await fixture('014535-2026');
const bundle = () => createBundle(structuredClone(baseline), structuredClone(amendment));

test('original signatures pass and verdicts reproduce across portable JSON', () => {
  const result = recompute(parseBundle(JSON.stringify(bundle())));
  assert.equal(result.sources.baseline.state, 'verified');
  assert.equal(result.sources.amendment.state, 'verified');
  assert.deepEqual(result.claims.map(({ computed, state }) => [computed, state]), [['503', 'supported'], ['0', 'supported']]);
  assert.equal(result.sources.amendment.evidence.fields.amount, '750000');
  assert.ok(result.sources.baseline.evidence.captured > result.sources.amendment.evidence.captured);
});

test('a claimed 504 hours is contradicted while GBP 0.000 remains equal', () => {
  const changed = bundle();
  changed.claims = { deadline: '504', estimate: '0.000' };
  assert.deepEqual(recompute(changed).claims.map(x => x.state), ['contradicted', 'supported']);
});

test('changing data, source, or original signature rejects evidence', () => {
  for (const mutate of [
    p => { p.data = p.data.replace('750000', '750001'); },
    p => { p.request.url = 'https://example.com/009845-2026'; },
    p => { p.signatures[0] = amendment.signatures[0]; }
  ]) {
    const changed = bundle();
    mutate(changed.proofs.baseline);
    const result = recompute(changed);
    assert.equal(result.sources.baseline.state, 'rejected');
    assert.ok(result.claims.every(x => x.state === 'unresolved'));
  }
});

test('swapped release roles are rejected', () => {
  const result = recompute(createBundle(amendment, baseline));
  assert.equal(result.sources.baseline.state, 'rejected');
  assert.equal(result.sources.amendment.state, 'rejected');
});

test('partial bundles and unparseable assertions stay unresolved', () => {
  const missing = bundle();
  missing.proofs.amendment = null;
  assert.ok(recompute(missing).claims.every(x => x.state === 'unresolved'));
  const invalid = bundle();
  invalid.claims.estimate = '0.0000000001';
  assert.equal(recompute(invalid).claims[1].state, 'unresolved');
});

test('import rejects caller-supplied results and oversized input', () => {
  const invalid = bundle();
  invalid.results = ['supported'];
  assert.throws(() => parseBundle(JSON.stringify(invalid)), /unsupported/i);
  assert.throws(() => parseBundle(' '.repeat(80001)), /80 KB/);
});

test('normalizes offset timestamps and rejects impossible dates', () => {
  assert.equal(normalizeInstant('2026-04-01T11:00:00+01:00'), '2026-04-01T10:00:00.000Z');
  assert.throws(() => normalizeInstant('2026-02-30T11:00:00Z'));
  assert.throws(() => normalizeInstant('2026-04-01T11:00:00'));
});
