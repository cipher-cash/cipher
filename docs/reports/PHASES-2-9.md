# Phases 2–9 Report

Date: 2026-12-13. Phases 2–7 complete locally; Phase 8 tooling complete, public testnet deployment pending;
Phase 9 gated. Nothing is audited. Verifier keys are insecure development keys.

## Phase 2 — Contract foundation

`AccessControlManager` (OZ DefaultAdminRules, ≥ 1-day admin delay), `ProtocolRegistry`, `NetworkRegistry`,
`AssetRegistry` (caps, defensive token reads), `VerifierRegistry` (append-only), `NullifierRegistry`,
`FeeManager` (≤ 0.5% constant cap), `EmergencyPauseManager` (deposits-only, ≤ 3 days, cooldown),
`CompliancePolicyManager` (fail-closed screening, ASP root history), `BoundedCall` (return-bomb safe),
`IProtocolEvents`, `docs/ROLES.md`.

## Phase 3 — Cryptography

`circuits/specifications/SPEC.md`; `withdraw.circom` (11,456 non-linear constraints) and `commitment.circom`;
reference vectors from circomlibjs cross-checked against poseidon-lite and poseidon-solidity; development
trusted setup (2^15, single party, **insecure**); generated Groth16 verifiers; `MerkleTreeManager` and
`PrivacyPoolCore` (deposit / partial withdraw with change note / ragequit); `@cipher-protocol/crypto`.
Per-chain verifier probe (eth_call + state override): correct results on **12/12 mainnets** and 10/12 testnets.

## Phase 4 — Backend

`services/indexer` (finalized-only, transactional cursor, idempotent, Postgres), `services/api` (read-only,
zod validation, rate limiting, no IP logging, RBAC-protected audit-log endpoint, audit trail),
`services/monitoring` (state-transition alerts, console + https webhook sinks, resolution notices).

## Phase 5 — Frontend

wagmi 2.19.5 + RainbowKit 2.2.11; 24 chains; network banner with switch/reject handling; dashboard (wallet,
network, protocol status, assets, addresses, activity, security notices); networks, assets, activity,
analytics (counts only, no TVL), security center, settings; `/docs`. Explicit loading/empty/error states;
no fabricated data.

## Phase 6 — SDK

`@cipher-protocol/sdk`: generated ABIs, `CipherClient` (status, assets, pool state, nullifiers, events,
subscriptions, transaction tracking), typed `CipherError` codes with revert decoding, README.

## Phase 7 — Internal security review

Threat model v0.2 (25 threats with evidence), Slither (2 Low, accepted), coverage 98.6% lines / 87.7% branches
(combined profiles), malicious-token and reentrancy tests, ABI admin-surface guard, dependency audit
(12 → 2 accepted advisories via overrides), `AUDIT_PREP.md`.

## Phase 8 — Testnet (partial)

`scripts/foundry/Deploy.s.sol` (role bootstrap, renounce, delayed admin hand-over, mainnet guard) with tests;
broadcast to local anvil and a real deposit; integration suites deploy fresh stacks; runbooks
(`DEPLOYMENT.md`, `INCIDENT_RESPONSE.md`); automated incident drill. **Not done:** public testnet deployment,
explorer verification, real-wallet testing (requires owner-provided funded keystore, multisigs, WalletConnect id).

## Phase 9 — Mainnet readiness

`MAINNET_READINESS.md`: 12 gates, none passed. Mainnet deployment is blocked in code.

## Verification run (final, 2026-12-13)

| Command                                                      | Result                                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `pnpm build` / `pnpm typecheck` / `pnpm lint`                | ✅                                                                                      |
| `pnpm test`                                                  | ✅ 82 tests (chain-config 27, crypto 19, sdk 7, indexer 7, api 7, monitoring 5, web 10) |
| `FOUNDRY_PROFILE=ci forge test`                              | ✅ 58 tests (10,000 fuzz runs, 1,024 invariant runs)                                    |
| `pnpm test:zk`                                               | ✅ 11 tests with real Groth16 proofs                                                    |
| `pnpm test:circuits`                                         | ✅ 15 tests                                                                             |
| `pnpm test:integration`                                      | ✅ 9 tests against anvil (sdk 5, indexer 2, monitoring 2)                               |
| `forge fmt --check`, `pnpm format:check`, `forge build` lint | ✅ 0 warnings                                                                           |
| `pnpm audit --audit-level low`                               | ✅ 0 unaccepted (2 accepted, documented)                                                |
| Slither 0.11.3                                               | 2 Low (accepted)                                                                        |

## Bugs found and fixed during the work

- Test-side: `vm.prank` consumed by library/view calls (3×); memory-array aliasing in a tamper test; a
  flawed wrap-around test design (replaced by the correct `p − 1` attack); wrong anvil address checksum.
- Contract-side: ragequit replay surfaced a panic instead of a clear error after CEI reordering → early nullifier check.
- Deploy script: `SOURCE_COMMIT` parsed as bytes32 instead of a 20-byte commit hash.
- Config: an API `test:integration` script with no tests; pnpm duplicate `allowBuilds` keys.

## Known limitations

Insecure dev keys · no audit · deposit ~1.05M gas · no relayer · no client-side note storage/browser proving yet ·
ZKsync native path missing · ZKsync Sepolia and Scroll Sepolia RPC issues · Polygon verifier gas +53% ·
WalletConnect flows untested without a project id · Docker unavailable locally (compose untested) ·
no visual browser review of the UI · GitHub Actions never run (no remote) · nothing committed to git.

## Exact next task

Provide a funded Sepolia/Base Sepolia deployer keystore, a Safe for `FINAL_ADMIN`, guardian and ASP
addresses, and a WalletConnect project id; then run `docs/DEPLOYMENT.md` on Base Sepolia.
