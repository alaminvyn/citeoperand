# Architecture

Both the static browser app and the Node reviewer evaluate the same typed report graph.

```text
Original Primus proof → authenticated field ─┐
                                             ├→ calculation → claim status → dependent claims
Supported upstream claim ────────────────────┘
```

## Source profiles

The verifier reuses the established Enterprise digest encoding, recovers the pinned Primus signer with ethers, and preserves original signed strings. Source profiles validate exact request URLs, HTTP method, recipient, mode, ordered selectors, disclosure conditions and signed identities before making fields available.

- **Find a Tender UK4.** Accepts matching release URL, notice and release IDs, baseline or amendment tag, and the supported selector layout. Comparison identity includes signed OCID, buyer and tender ID. The Manchester example is a fixture, not the only accepted release pair. A pair with the same identifiers establishes a comparison between its signed snapshots. It cannot prove there were no intervening publications.
- **Kraken XBT/USDT depth.** Accepts the documented public order-book endpoint and compatible signed depth profiles. Prices are USDT/BTC, quantities are BTC and level times are signed epoch seconds. Operand comparisons must come from the same signed snapshot.

## Types and graph rules

A v2 bundle contains proof slots and claims. Each claim lists a whitelisted operation, references to evidence fields or other claims, and the author's assertion. The graph rejects cycles and missing references. A contradictory or unresolved upstream claim blocks dependent claims. Bundles carry no precomputed outcomes or executable expressions.

Exact rational arithmetic handles decimal inputs and repeating fractions. UTC instants use integer milliseconds, and elapsed hours are exact fractions when needed. Addition, subtraction, ratios, percentage change, and comparisons enforce matching field meaning, context and units. Multiplication supports price × quantity within a single signed market snapshot. The engine rejects mixed currencies, mismatched identifiers, invalid release order and division by zero.

## Conflict, impact and revision review

Two authenticated copies with the same signed procurement release URL conflict when overlapping signed fields disagree. The engine compares normalized timestamps and equivalent decimal spellings. It marks operands from the disputed release unresolved and propagates that state through dependent claims. Separate releases and market snapshots keep their own contexts. Archive attribution follows known proof digests across import, export and reuse.

The downstream inspector follows references from an evidence slot or selected claim, with a visited set to bound cyclic traversal. Version comparison independently recomputes two report definitions and matches evidence slot IDs and claim IDs. It describes changes in the author’s input and the resulting verification, including indirect effects. Captured baselines and workspaces live in the current tab. JSON export preserves a revision for later comparison. Reviewer mode presents the same graph and source inspector with editing controls locked.

## Base Sepolia

The browser and CLI can call the existing SeismicLock project-operated verifier. They verify chain ID, contract bytecode and attestor registration at a common block before asking the contract to check the original proofs. This confirms proof signatures only. Report calculations and dependency decisions remain local. The official Primus deployment has a different signer policy for these artifacts.
