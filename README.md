# CiteOperand

**Every claim, traceable to its source.**

[Production app](https://citeoperand.vercel.app/) · [Manchester report](public/evidence/citeoperand-manchester-report.json) · [Kraken report](public/evidence/citeoperand-kraken-report.json) · [Submission PDF](output/pdf/CiteOperand.pdf)

CiteOperand is a report builder for independently reproducible numerical claims. Attach original Primus zkTLS evidence, choose authenticated operands, define a typed operation and enter the reported value. The evidence trail shows which source fields and upstream claims support the result.

## Review or build a report

1. Select a historical case or choose **New report**. Use **Add proof** to attach a compatible original Primus JSON envelope.
2. Add a claim, choose its operation and operands, and enter the reported value. **Recompute claim** shows the exact result and whether the report is supported, contradicted, or unresolved.
3. Select a graph node to inspect the signed fields or follow an upstream claim. A missing or contradicted upstream claim blocks its dependents.
4. Export the report. Import it in a separate browser or pass it to the Node reviewer. The bundle carries original proof contents and claim definitions. The reviewer recomputes the results.
5. Optionally choose **Check on Base Sepolia**. The public project-operated verifier checks original proof signatures at a common block. The browser or CLI performs the calculation.

### Two genuine historical demonstrations

| Case | Reproduced results |
| --- | --- |
| Manchester procurement | Deadline extension **503 hours** after UTC normalization. Estimated value changed by **£0**, with **£750,000** signed in both releases. Original proofs from the owner-published [ClauseLatch archive](https://github.com/alaminvyn/clauselatch-primus/tree/main/evidence). |
| Kraken XBT/USDT liquidity snapshot | Best bid–ask spread **0.1 USDT/BTC**. Best ask level notional **292.7495 USDT**. The claim **best bid exceeds best ask** evaluates to **false**. Original proof from the owner-published [RouteWitness archive](https://github.com/alaminvyn/routewitness-primus/blob/main/evidence/kraken-production-attestation.json). These calculations describe the signed book, not a fill, trade, or current quote. |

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

The CLI exits nonzero if a claim is contradicted or unresolved. The previous Manchester bundle schema is accepted and migrated on import. [Architecture](docs/ARCHITECTURE.md) · [Security and scopes](docs/SECURITY.md) · [Release audit](docs/RELEASE-AUDIT.md) · [Base Sepolia evidence](docs/base-sepolia-v2.json) · [Desktop](docs/screenshots/desktop.jpg) · [Mobile](docs/screenshots/mobile.jpg)
