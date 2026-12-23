import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { AbiCoder } from 'ethers';
import { BASE_CHAIN, BASE_VERIFIER, verifyOnBase } from '../src/base.js';
import { SIGNER } from '../src/proof.js';
import { createBundle, recompute } from '../src/report.js';

const read = async id => JSON.parse(await readFile(new URL('../public/evidence/' + id + '.primus.json', import.meta.url), 'utf8'));
const report = recompute(createBundle(await read('009845-2026'), await read('014535-2026')));
const coder = AbiCoder.defaultAbiCoder();

function transport({ chain = '0x14a34', code = '0xff', reject = false } = {}) {
  const calls = [];
  const fetch = async (_url, options) => {
    const { method, params, id } = JSON.parse(options.body);
    calls.push({ method, params });
    const reply = { jsonrpc: '2.0', id };
    if (method === 'eth_chainId') reply.result = chain;
    else if (method === 'eth_blockNumber') reply.result = '0x123';
    else if (method === 'eth_getCode') reply.result = code;
    else if (method === 'eth_call') {
      if (params[0].data.length === 74) reply.result = coder.encode(['address', 'string'], [SIGNER, '']);
      else if (reject) reply.error = { message: 'execution reverted: Invalid signature' };
      else reply.result = '0x';
    } else assert.fail('Unexpected RPC method: ' + method);
    return Response.json(reply);
  };
  return { fetch, calls };
}

test('the on-chain check uses one pinned block and verifies both original envelopes', async () => {
  const stub = transport();
  const result = await verifyOnBase(report.sources, stub.fetch);
  assert.equal(result.chainId, BASE_CHAIN);
  assert.equal(result.block, 0x123);
  assert.equal(result.verifier, BASE_VERIFIER);
  assert.deepEqual(result.proofs.map(x => x.result), ['accepted', 'accepted']);
  const calls = stub.calls.filter(x => x.method === 'eth_call');
  assert.equal(calls.length, 3);
  assert.ok(calls.every(x => x.params[0].to === BASE_VERIFIER && x.params[1] === '0x123'));
});

test('RPC chain mismatch, empty code and verifier rejection cannot pass', async () => {
  await assert.rejects(verifyOnBase(report.sources, transport({ chain: '0x1' }).fetch), /different chain/);
  await assert.rejects(verifyOnBase(report.sources, transport({ code: '0x' }).fetch), /no contract code/);
  await assert.rejects(verifyOnBase(report.sources, transport({ reject: true }).fetch), /rejected the proof/);
});

test('failed offline proof blocks any RPC request', async () => {
  const stub = transport();
  await assert.rejects(verifyOnBase({ baseline: { state: 'missing' } }, stub.fetch), /offline verification/);
  assert.equal(stub.calls.length, 0);
});
