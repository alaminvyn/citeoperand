# Architecture

CiteOperand is a static application with two execution paths that share the same report engine. The browser renders the evidence graph and inspector. The Node CLI reconstructs the same report without the browser.

```text
Original signed proof  →  authenticated field  →  typed calculation  →  report assertion
        base proof      →  date or GBP amount   ↗       ↘ supported, contradicted, unresolved
        amendment       →  date or GBP amount   ↗
```

## Verification boundary

`src/proof.js` adapts the owner’s audited ClauseLatch Manchester selector profile. It checks the release-specific URL, HTTP verb, recipient, mode, exact ordered descriptors and disclosure conditions. It reconstructs the Enterprise attestation digest using the established ethers library and requires recovery of the pinned Primus signer. It verifies signed release IDs, a shared procurement identity and a valid publication and capture relationship before exposing fields. The original signed JSON strings remain intact.

## Report evaluation

`src/report.js` defines the two versioned claim operations. The release pair must share the procurement ID, tender ID and buyer. The amendment must be published later regardless of capture order. Deadline differences use integer milliseconds from offset-aware timestamps. Currency subtraction uses scaled integers, and both inputs must be signed GBP values. An exact recomputation equal to the asserted value is supported. A different value is contradicted. Missing inputs, rejected evidence and invalid arithmetic produce unresolved claims.

The portable `citeoperand.bundle.v1` format carries the case identifier, author assertions and untouched proof contents. The dependency graph is reconstructed from the case policy, with proof digests on the input edges. Import supplies no cached verdicts, executable expressions, HTML or server-side rules. A reviewer can inspect the same report in a second environment with the Node CLI.

## Base Sepolia

The explicit chain check validates chain ID 84532, pins a common block, confirms deployed bytecode, checks the project verifier’s attestor registry, and calls `verifyAttestation` for both original proofs. The published observation records block, verifier, signer, release IDs and digests. Contract acceptance applies to the proof signatures. Claim computation remains local and independently reproducible. The static site and CLI use the same read-only function.
