# Release audit

The production application was built from commit `497cbb7`. The final repository adds this release evidence and the submission packet. Vercel production is served at [citeoperand.vercel.app](https://citeoperand.vercel.app/). The deployment uses the approved CLI publication on the existing Vercel scope. Automatic Git integration is unavailable for this project.

| Builder criterion | Verified capability | Scope |
| --- | --- | --- |
| Technical complexity | Real Primus signature recovery, pinned signer and release policy, exact signed selectors, typed arithmetic, independently importable evidence, and matching Base Sepolia contract calls. | The calculation policy is defined for the two Manchester releases. The contract checks proof signatures. |
| Practical feasibility and utility | The original deadline extension recomputed to 503 hours and the estimate difference to £0. A 504-hour assertion was contradicted and retained that result through export and import. | The proof describes archived releases and cannot determine the current tender position. |
| Completeness and UI | Desktop review exercised the graph and project verifier. A 390 CSS-pixel browser test checked horizontal containment, reduced motion, contradiction and bundle round-trip. Original branding assets, responsive screenshots and a linked two-page PDF are included. | Import accepts the documented CiteOperand schema for the reviewed case. |

The 10 automated Node tests passed after the final production dependency update. The npm production audit reported zero known vulnerabilities. [Browser result](browser-audit.json) · [Base Sepolia evidence](base-sepolia-verification.json) · [Architecture](ARCHITECTURE.md) · [Security model](SECURITY.md)

The deployed verifier is operated by SeismicLock. The archived proofs remain independently verifiable in the browser and CLI when the public Base RPC is unavailable.
