# CiteOperand

**Every claim, traceable to its source.**

[Production app](https://citeoperand.vercel.app/) · [Submission PDF](output/pdf/CiteOperand.pdf)

CiteOperand is a report builder for independently reproducible numerical claims. Attach original Primus zkTLS evidence, choose authenticated operands, define a typed operation and enter the reported value. The evidence trail shows which source fields and upstream claims support the result.

## Review or build a report

1. Start in the blank workspace, name a report, and use **Add proof** to attach a compatible original Primus JSON envelope. The workspace menu also has historical fixtures for testing. Reports stay in the current tab until you export them.
2. Add a claim, choose its operation and operands, and enter the reported value. **Recompute claim** shows the exact result and whether the report is supported, contradicted, or unresolved.
3. Select a graph node to inspect signed fields or follow an upstream claim. The downstream panel shows claims affected by rejected, missing or contradictory inputs. Two authenticated copies of the same procurement release with conflicting fields block claims that use either copy.
4. Choose **Capture baseline**, then revise the report and open **Compare versions**. You can also import an earlier export as a baseline. The comparison explains changes to evidence slots, formulas, reported values, exact results and verification states. It matches claims by exported ID.
5. Export the report and open it in a separate browser with **Reviewer mode**, or pass it to the Node reviewer. Both recompute from the original proof contents and claim definitions carried in the bundle. Reviewer mode locks editing controls.
6. Optionally choose **Check on Base Sepolia**. The public project-operated verifier checks original proof signatures at a common block. The browser or CLI performs the calculation.

### Attributed historical test fixtures

| Case | Reproduced results |
| --- | --- |
| [Manchester procurement](public/evidence/citeoperand-manchester-report.json) | Deadline extension **503 hours** after UTC normalization. Estimated value changed by **£0**, with **£750,000** signed in both releases. Original proofs from the owner-published [ClauseLatch archive](https://github.com/alaminvyn/clauselatch-primus/tree/main/evidence). |
| [Kraken XBT/USDT liquidity snapshot](public/evidence/citeoperand-kraken-report.json) | Best bid–ask spread **0.1 USDT/BTC**. Best ask level notional **292.7495 USDT**. The claim **best bid exceeds best ask** evaluates to **false**. The calculation describes the signed snapshot. Original proof from the owner-published [RouteWitness archive](https://github.com/alaminvyn/routewitness-primus/blob/main/evidence/kraken-production-attestation.json). |

## Run locally or independently verify an export

Use standalone Node.js 24 and npm.

```sh
npm ci
npm test
npm run dev
npm run build
npm run verify -- public/evidence/citeoperand-manchester-report.json
npm run verify -- public/evidence/citeoperand-kraken-report.json
node scripts/base-check.js
```

The CLI exits nonzero for rejected evidence, conflicts, and contradicted or unresolved claims. The previous Manchester bundle schema is accepted and migrated on import. Authoring is reusable within the two supported source profiles. An independent flagship proof source was unavailable at release. [Architecture](docs/ARCHITECTURE.md) · [Security and scopes](docs/SECURITY.md) · [Release audit](docs/RELEASE-AUDIT.md) · [Base Sepolia evidence](docs/base-sepolia-v2.json) · [Desktop](docs/screenshots/desktop.jpg) · [Mobile](docs/screenshots/mobile.jpg)
