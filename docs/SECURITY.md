# Security and scope

Primus authenticates selected fields of an upstream response. CiteOperand checks declared claims against those fields. The platform does not establish current tender state, prove payment or trade execution, or certify evidence from arbitrary endpoints.

Supported profiles are Find a Tender UK4 releases and Kraken XBT/USDT depth under the pinned attestor, MPC-TLS mode, neutral recipient, and expected disclosure selectors. Unknown sources, unrecognized recipients, signed context changes and unsupported field types do not enter calculations. The signed snapshot scope prevents arithmetic across distinct market captures. Report edits are not signed by Primus.

Proof import is local and checks the envelope before attaching it. Report import validates a bounded schema, authenticates proofs independently and recomputes claim dependencies. Missing or rejected proofs and contradictory or unresolved inputs block dependent claims. The builder uses typed operations and exact arithmetic. It accepts no executable formula text. Drafts are session-local until exported.

The app is static. Source files are read from the app origin. The optional **Check on Base Sepolia** action sends original public envelopes in read-only calls to the public Base RPC. The browser CSP limits connections to the app origin and the configured RPC. If the RPC fails, historical local verification remains available. No wallet, transaction, payment or fresh attestation is required.

Base Sepolia uses the existing SeismicLock **project-operated** verifier. This does not validate the app's arithmetic or assert universal compatibility with an official Primus deployment. Original evidence is attributed to the public data sources UK Find a Tender and Kraken, captured by ClauseLatch and RouteWitness respectively, and signed by Primus.
