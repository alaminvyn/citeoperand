import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { compareReports, derived, downstreamClaims, findEvidenceConflicts, importReport, kraken, manchester, newReport, recomputeReport, ref } from '../src/builder.js';

const read = async file => JSON.parse(await readFile(new URL('../public/evidence/' + file, import.meta.url), 'utf8'));
const before = await read('009845-2026.primus.json');
const after = await read('014535-2026.primus.json');
const book = await read('kraken-production-attestation.json');
const extra = (id, op, operands, expected) => ({ id, title: id, op, operands, expected });

test('both genuine domains verify and reproduce their exact historical claims', () => {
  const procurement = recomputeReport(manchester(before, after));
  const market = recomputeReport(kraken(book));
  assert.deepEqual(procurement.claims.map(({state,computed}) => [state,computed]), [['supported','503'],['supported','0']]);
  assert.deepEqual(market.claims.map(({state,computed}) => [state,computed]),
    [['supported','0.1'],['supported','292.7495'],['supported','false']]);
  assert.equal(market.sources['order-book'].evidence.domain,'market');
});

test('a newly authored report imports a genuine proof and evaluates without fixed case claims', () => {
  const report = newReport('Order-book calculation');
  report.evidence.first = book;
  report.claims.push(extra('pct','change',[ref('first','asks_0_price'),ref('first','bids_0_price')],'50/292749'));
  report.claims.push(extra('ratio','divide',[ref('first','asks_0_quantity'),ref('first','bids_0_quantity')],'2.5'));
  report.claims.push(extra('sum','add',[ref('first','asks_0_quantity'),ref('first','asks_0_quantity')],'0.010'));
  const results = recomputeReport(importReport(JSON.stringify(report))).claims;
  assert.deepEqual(results.map(item => [item.state,item.computed]), [['supported','50/292749'],['supported','2.5'],['supported','0.01']]);
});

test('tampering, missing evidence, and upstream contradictions propagate', () => {
  const report = kraken(structuredClone(book));
  report.claims.push(extra('derived-spread','value',[derived('spread')],'0.1'));
  assert.equal(recomputeReport(report).claims.at(-1).state,'supported');
  report.claims[0].expected = '0.2';
  assert.match(recomputeReport(report).claims.at(-1).reason,/upstream.*contradicted/i);
  report.evidence['order-book'].data = report.evidence['order-book'].data.replace('58549.90000','58550.90000');
  assert.equal(recomputeReport(report).sources['order-book'].state,'rejected');
  assert.equal(recomputeReport(report).claims.at(-1).state,'unresolved');
  delete report.evidence['order-book'];
  assert.match(recomputeReport(report).claims[0].reason,/missing/i);
});

test('unit, field meaning and cross-domain mismatches stay unresolved', () => {
  const report = manchester(before, after);
  report.evidence.book = book;
  report.claims.push(extra('mixed','subtract',[ref('amendment','amount'),ref('book','bids_0_price')],'0'));
  report.claims.push(extra('wrong-unit','add',[ref('book','bids_0_price'),ref('book','bids_0_quantity')],'1'));
  report.claims.push(extra('wrong-date','elapsed',[ref('amendment','deadline'),ref('baseline','published')],'503'));
  assert.match(recomputeReport(report).claims[2].reason,/different procurements or signed market snapshots/i);
  assert.match(recomputeReport(report).claims[3].reason,/units/i);
  assert.match(recomputeReport(report).claims[4].reason,/compatible signed instants/i);
});

test('cycles, division by zero, and reversed amendments are unresolved', () => {
  const report = manchester(before, after);
  report.claims.push(extra('a','value',[derived('b')],'0'),extra('b','value',[derived('a')],'0'));
  report.evidence.book = book;
  report.claims.push(extra('zero','subtract',[ref('book','bids_0_price'),ref('book','bids_0_price')],'0'));
  report.claims.push(extra('math','divide',[derived('zero'),derived('zero')],'1'));
  report.claims[0].operands.reverse();
  const results = recomputeReport(report).claims;
  assert.match(results[0].reason,/later published amendment/i);
  assert.match(results[2].reason,/cyclic/i);
  assert.match(results[5].reason,/division by zero/i);
});

test('legacy Manchester bundles migrate and unknown operations or computed overrides are rejected', async () => {
  const legacy = await read('citeoperand-manchester-evidence.json');
  assert.equal(recomputeReport(importReport(JSON.stringify(legacy))).claims[0].computed,'503');
  const report = kraken(book);
  report.claims[0].computed = 'verified';
  assert.throws(() => importReport(JSON.stringify(report)), /malformed/i);
  delete report.claims[0].computed;
  report.claims[0].op = 'eval';
  assert.throws(() => importReport(JSON.stringify(report)), /malformed/i);
});

test('a revision explains an invalid proof and every changed downstream claim', () => {
  const original = kraken(book);
  original.claims.push(extra('derived-spread', 'value', [derived('spread')], '0.1'));
  original.claims.push(extra('second-hop', 'value', [derived('derived-spread')], '0.1'));
  const changed = structuredClone(original);
  changed.evidence['order-book'].data = changed.evidence['order-book'].data.replace('58549.90000', '58550.90000');
  const diff = compareReports(original, changed);
  assert.deepEqual(diff.sourceChanges, [{ id: 'order-book', detail: 'Proof envelope replaced', before: 'verified', after: 'rejected' }]);
  assert.deepEqual(downstreamClaims(original.claims, 'claim', 'spread').map(claim => claim.id), ['derived-spread', 'second-hop']);
  assert.equal(downstreamClaims(original.claims, 'evidence', 'order-book').length, 5);
  assert.equal(diff.claimChanges.length, 5);
  assert.ok(diff.claimChanges.at(-1).changes.some(change => change.includes('supported → unresolved')));
  assert.deepEqual(compareReports(original, original).claimChanges, []);
});

test('conflict policy compares two authenticated copies of one release and ignores normal amendments', () => {
  const fixtures = recomputeReport(manchester(before, after)).sources;
  const sameRelease = structuredClone(fixtures.baseline);
  sameRelease.evidence.fields.amount = '750000.00';
  assert.deepEqual(findEvidenceConflicts({ ...fixtures, copy: sameRelease }), []);
  // Exercise the policy after authentication using an in-memory model only.
  sameRelease.evidence.fields.amount = '750001';
  assert.deepEqual(findEvidenceConflicts({ ...fixtures, copy: sameRelease }), [
    { left: 'baseline', right: 'copy', fields: ['amount'] }
  ]);
  sameRelease.state = 'rejected';
  assert.deepEqual(findEvidenceConflicts({ ...fixtures, copy: sameRelease }), []);
});
