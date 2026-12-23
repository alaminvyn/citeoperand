import { readFile } from 'node:fs/promises';
import { importReport, manchester, recomputeReport } from '../src/builder.js';

try {
  const file = process.argv[2];
  const evidence = name => readFile(new URL('../public/evidence/' + name + '.primus.json', import.meta.url), 'utf8').then(JSON.parse);
  const report = file ? importReport(await readFile(file, 'utf8')) :
    manchester(await evidence('009845-2026'), await evidence('014535-2026'));
  const verified = recomputeReport(report);
  console.log(JSON.stringify({
    report: report.title,
    sources: Object.fromEntries(Object.entries(verified.sources).map(([role, source]) => [role, {
      state: source.state, id: source.evidence?.id, digest: source.evidence?.digest, reason: source.reason
    }])),
    claims: verified.claims.map(({ id, computed, expected, state, unit, reason, inputs }) => ({
      id, computed, expected, state, unit, reason, inputs: inputs.map(input => input.ref ?? null)
    }))
  }, null, 2));
  if (!verified.claims.length || verified.claims.some(claim => claim.state !== 'supported')) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
