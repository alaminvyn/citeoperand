import { readFile } from 'node:fs/promises';
import { importReport, kraken, manchester, recomputeReport } from '../src/builder.js';
import { verifyOnBase } from '../src/base.js';

try {
  const files = process.argv.slice(2);
  const readProof = async name => JSON.parse(await readFile(new URL('../public/evidence/' + name, import.meta.url), 'utf8'));
  const reports = files.length ? await Promise.all(files.map(async file => importReport(await readFile(file, 'utf8')))) : [
    manchester(await readProof('009845-2026.primus.json'), await readProof('014535-2026.primus.json')),
    kraken(await readProof('kraken-production-attestation.json'))
  ];
  const sources = Object.fromEntries(reports.flatMap((report, index) =>
    Object.entries(recomputeReport(report).sources).map(([name, source]) => [index + ':' + name, source])));
  console.log(JSON.stringify({ ...await verifyOnBase(sources), checkedAt: new Date().toISOString() }, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
