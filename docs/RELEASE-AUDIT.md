# Release audit

Production runs the build from Git checkpoint `9afd70a`. The previous release and verifier checkpoints remain recoverable at `2eaf982`, `460b376` and `8d22903`. [Production app](https://citeoperand.vercel.app/)

| Builder criterion | Verified result | Remaining scope |
| --- | --- | --- |
| Technical complexity | The browser and CLI authenticate original Primus envelopes, apply exact typed arithmetic and propagate missing, disputed or rejected evidence through the dependency graph. Baseline comparison independently recomputes both revisions and explains changes in calculated values and verification. | Evidence conflict coverage tests the authenticated-field policy using in-memory models. The released fixtures contain no pair of conflicting authentic copies of one release. |
| Practical feasibility and utility | In production, an author built a two-claim report from a genuine envelope, changed the reported notional, and saw the resulting contradiction and unresolved dependent. A clean portable export restored both supported claims. An altered proof was rejected and blocked both claims. | The importer supports the documented UK4 and Kraken profiles. Both packaged examples are attributed historical fixtures. No authorized independent flagship proof source was established. |
| Completeness and UI | Production Chromium checks exercised authoring, source inspection, reviewer mode, revision capture and import, and report export/import. At 390 CSS pixels the reviewer layout had no horizontal overflow. Reduced motion was enabled in the mobile check. | Drafts and captured baselines are tab-local until exported. The interface has no account or shared revision storage. |

All 18 Node tests passed. The three original proofs passed the project-operated SeismicLock verifier in read-only calls on Base Sepolia block 75,659,801. The contract verifies attestation signatures. Source policy, claim calculations and graph decisions run locally. [Browser results](browser-audit.json) · [Base Sepolia results](base-sepolia-v2.json) · [Architecture](ARCHITECTURE.md) · [Security model](SECURITY.md)

The [desktop screenshot](screenshots/desktop.jpg) shows a revision mismatch and its downstream impact. The [mobile screenshot](screenshots/mobile.jpg) shows reviewer mode with the attributed Kraken fixture. The [review packet](../output/pdf/CiteOperand.pdf) includes a reproducible workflow and links to the fixture bundles.
