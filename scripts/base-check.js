import { readFile } from 'node:fs/promises';
import { createBundle, recompute } from '../src/report.js';
import { verifyOnBase } from '../src/base.js';

try {
  const readProof = async id => JSON.parse(await readFile(new URL('../public/evidence/' + id + '.primus.json', import.meta.url), 'utf8'));
  const report = recompute(createBundle(await readProof('009845-2026'), await readProof('014535-2026')));
  console.log(JSON.stringify({ ...await verifyOnBase(report.sources), checkedAt: new Date().toISOString() }, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
