import { Interface } from 'ethers';
import { requireThat, SIGNER } from './proof.js';

export const BASE_CHAIN = 84532;
export const BASE_RPC = 'https://sepolia.base.org';
export const BASE_VERIFIER = '0xebD80C84e4Ae5433D48a6C5b85aAa5a2cC2d8e30';
export const BASE_EXPLORER = 'https://sepolia.basescan.org';
const abi = new Interface([
  'function _attestorsMapping(address) view returns (address attestorAddr, string url)',
  'function verifyAttestation((address recipient,(string url,string header,string method,string body) request,(string keyName,string parseType,string parsePath)[] reponseResolve,string data,string attConditions,uint64 timestamp,string additionParams,(address attestorAddr,string url)[] attestors,bytes[] signatures) attestation) view'
]);

export async function verifyOnBase(sources, transport = fetch) {
  const evidence = Object.values(sources).map(source => source?.evidence);
  requireThat(evidence.length > 0 && evidence.every(Boolean), 'All included proofs must pass offline verification first.');
  let id = 0;
  async function rpc(method, params = []) {
    const response = await transport(BASE_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    });
    requireThat(response.ok, 'Base Sepolia RPC returned HTTP ' + response.status + '.');
    const payload = await response.json();
    if (payload.error) {
      const message = String(payload.error.message ?? '');
      if (/revert|invalid signature/i.test(message)) throw new Error('The project-operated verifier rejected the proof or call.');
      throw new Error('Base Sepolia RPC could not complete the read-only call.');
    }
    requireThat(typeof payload.result === 'string', 'Unexpected Base Sepolia RPC response.');
    return payload.result;
  }
  const [network, block] = await Promise.all([rpc('eth_chainId'), rpc('eth_blockNumber')]);
  requireThat(Number(network) === BASE_CHAIN, 'The RPC endpoint returned a different chain.');
  requireThat(/^0x[\da-f]+$/i.test(block), 'Base Sepolia RPC returned an invalid block.');
  const call = (name, args) => rpc('eth_call', [{ to: BASE_VERIFIER, data: abi.encodeFunctionData(name, args) }, block]);
  const [code, registry] = await Promise.all([
    rpc('eth_getCode', [BASE_VERIFIER, block]), call('_attestorsMapping', [SIGNER])
  ]);
  requireThat(/^0x(?:[\da-f]{2})+$/i.test(code), 'The project-operated verifier has no contract code at this block.');
  const [registered] = abi.decodeFunctionResult('_attestorsMapping', registry);
  requireThat(registered.toLowerCase() === SIGNER.toLowerCase(), 'The project-operated verifier does not list the pinned signer.');
  const proofs = await Promise.all(evidence.map(async item => {
    const returned = await call('verifyAttestation', [item.proof]);
    requireThat(returned === '0x', 'Unexpected verifier return data.');
    return { releaseId: item.id, proofDigest: item.digest, result: 'accepted' };
  }));
  return { chainId: BASE_CHAIN, block: Number(block), verifier: BASE_VERIFIER, signer: SIGNER,
    mode: 'read-only eth_call', proofs };
}
