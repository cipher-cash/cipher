# Development Roadmap

Each phase ends with passing tests and a report in `docs/reports/`. A phase is "done" only when its
implementation and tests demonstrate it works.

| #   | Phase                    | Delivered                                                                                                            | Status                                              |
| --- | ------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 1   | Foundation               | Monorepo, Foundry, Next.js, CI, chain registry + probes, architecture docs                                           | ✅ 2026-12-13                                       |
| 2   | Contract foundation      | AccessControlManager, registries, fee/pause/nullifier/compliance modules; unit, fuzz, invariant tests; ROLES.md      | ✅ 2026-12-13                                       |
| 3   | Cryptography             | SPEC.md, circuits, test vectors (3 implementations), dev setup, verifiers, PrivacyPoolCore, per-chain verifier probe | ✅ 2026-12-13 (dev keys)                            |
| 4   | Backend                  | Finalized-only indexer (Postgres), read API (rate limits, RBAC audit endpoint), monitoring + alert sinks             | ✅ 2026-12-13                                       |
| 5   | Frontend                 | Wallet connection (wagmi/RainbowKit), network switching, dashboard + 6 app pages, docs page                          | ✅ 2026-12-13                                       |
| 6   | SDK                      | `@cipher-protocol/sdk`, generated ABIs, typed errors, anvil integration tests                                        | ✅ 2026-12-13                                       |
| 7   | Internal security review | Threat model v0.2, Slither, coverage (98.6% lines), dependency audit + overrides, audit package                      | ✅ 2026-12-13 (not an audit)                        |
| 8   | Testnet                  | Deploy script + tests, local anvil deploy, runbooks, incident drill (local) — **public testnet deployment pending**  | ⏳ needs funded deployer + role holders             |
| 9   | Mainnet readiness        | Checklist only                                                                                                       | ⛔ gated on external audits, ceremony, legal review |

## Next tasks (in order)

1. Owner provides: testnet deployer keystore with test ETH, Safe/Timelock for admin, guardian and ASP multisigs, WalletConnect project id, dedicated RPCs.
2. Deploy to Ethereum Sepolia and Base Sepolia; register manifests; run the post-deploy checklist.
3. Client-side note management in the web app (encrypted local storage, export) and browser proving in a Web Worker.
4. Deposit gas optimisation (currently ~1.05M gas): inline Poseidon / LeanIMT evaluation.
5. Resolve ZKsync Sepolia RPC mismatch; build or exclude the zksolc deployment path.
6. Engage independent auditors (contracts + circuits); plan the MPC ceremony.
