# Security and scope

## Trust model

Primus signs what the upstream server returned for the selected fields. The archived release and its capture time bound each conclusion. Current tender status, amended terms issued later, and independent truth of the government's estimate remain outside this report. The signer address in unsigned metadata is checked against a pinned trust policy, and the recovered signature is the trust decision.

An imported bundle is untrusted. Size, schema, release relationship, request parameters, selectors and signed fields are verified. Failed or missing proofs cannot support report assertions. Text is escaped before rendering. Exact values are preserved when exporting signed envelopes. The verifier deliberately accepts only the two reviewed public releases and their fixed disclosure profiles.

## Network use

The app is static, with no account, analytics, collection endpoint, or background verification service. Bundled fixtures load from the app’s origin. The optional **Check on Base Sepolia** sends the original public proofs to the public Base RPC through read-only `eth_call`. The deployment CSP restricts network connections to the same origin and that RPC. The RPC can observe requests and can be unavailable. Local verification, calculation, and bundle export continue independently.

The Base contract is SeismicLock’s project-operated verifier. The Base Sepolia Primus-operated verifier uses a different attestor set and was not selected for this evidence. The project verifier does not execute the report rules or store report hashes. This workflow requires no wallet, gas, contract deployment or on-chain write.

## Reproduction

`node --test` exercises valid and malformed bundles, altered signed data, swapped release roles, exact decimal comparison, invalid dates and bounded chain-call behavior. Run `node scripts/verify.js <bundle.json>` for independent recomputation. Run `node scripts/base-check.js` only when a current read-only chain check is needed.
