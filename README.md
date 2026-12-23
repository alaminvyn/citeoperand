# CiteOperand

**Every claim, traceable to its source.**

[Open the production application](https://citeoperand.vercel.app/) · [Portable evidence bundle](public/evidence/citeoperand-manchester-evidence.json) · [Architecture](docs/ARCHITECTURE.md) · [Security and scope](docs/SECURITY.md) · [Base Sepolia observation](docs/base-sepolia-verification.json)

CiteOperand is a verification-first report reviewer. It preserves original Primus attestations, authenticates their disclosed fields, and recomputes typed report claims from those fields. Use the evidence trail to trace an assertion through its calculation back to the original signed source.

The historical Manchester case uses two UK Find a Tender releases. Submission moved from **11 March 2026, 11:00 UTC** to **1 April 2026, 10:00 UTC**, a **503-hour** extension. The signed estimate in each release was **£750,000**, a change of **£0**. The baseline proof was collected after the amendment proof. Signed publication time determines release order.

[Submission PDF](output/pdf/CiteOperand.pdf) · [Desktop screenshot](docs/screenshots/desktop.jpg) · [Mobile screenshot](docs/screenshots/mobile.jpg) · [Release audit](docs/RELEASE-AUDIT.md)

## Review the report

1. Open the report and select either claim.
2. Select the original notice, amendment, or calculation in the graph. The inspector shows the signed values and UTC normalization.
3. Enter `504` for the deadline claim and select **Recompute**. The source signatures still pass, and the claim is contradicted.
4. Export the bundle and import it in a separate session, or run the independent CLI below. The application recomputes verdicts from the imported proofs and stated numbers.
5. Optionally select **Check on Base Sepolia**. The project-operated verifier checks both proof signatures at the same block. The arithmetic is recomputed locally.

## Run locally

Use standalone Node.js 24 and npm.

```sh
npm ci
npm test
npm run verify
npm run verify -- public/evidence/citeoperand-manchester-evidence.json
npm run dev
npm run build
```

The CLI exits nonzero if an assertion is contradicted or unresolved. To reproduce the optional remote check, run `node scripts/base-check.js`.

## Evidence attribution

Original signed envelopes are copied byte for byte from the owner-published [ClauseLatch evidence archive](https://github.com/alaminvyn/clauselatch-primus/tree/main/evidence). The data issuer is [UK Find a Tender](https://www.find-tender.service.gov.uk/api/1.0/ocdsRecordPackages/ocds-h6vhtk-06469e). Primus is the signer. ClauseLatch supplied the historical archive and source profile. CiteOperand is a separate report calculation and evidence-review application. The [SeismicLock project verifier](https://sepolia.basescan.org/address/0xebD80C84e4Ae5433D48a6C5b85aAa5a2cC2d8e30) is operated by the project and runs the Primus verifier code with the signer used by these proofs.

The scope is historical and limited to this reviewed release pair. Fresh capture, wallet connection, and account credentials are unnecessary.
