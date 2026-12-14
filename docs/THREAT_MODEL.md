# Threat Model (v0.2 — Phase 7 review, 2026-12-13)

> Internal review only. Not a substitute for the independent audits listed in `MAINNET_READINESS.md`.
> Status legend: ✅ implemented and tested · ⚠️ partial / accepted limitation · ❌ open.

## Assets

1. User funds held in pools.
2. User note secrets.
3. Unlinkability of deposits and withdrawals.
4. Integrity of Merkle roots, nullifier set and verifier registry.
5. Admin keys / role holders.
6. Availability of withdrawals.
7. Integrity of the frontend delivered to users.

## Actors

Users · malicious users · MEV searchers/front-runners · compromised admin or guardian · malicious ASP ·
malicious/compromised RPC · malicious ERC-20 token · compromised dependency or CI · hosting/DNS attacker ·
chain reorgs or sequencer outages.

## Threats and mitigations

| #   | Threat                                         | Mitigation                                                                     | Evidence                                      | Status                                              |
| --- | ---------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------- | --------------------------------------------------- |
| T1  | Forged proof (under-constrained circuit)       | Deterministic outputs, range checks, review                                    | `circuits.test.ts` (15 cases)                 | ⚠️ needs external crypto review                     |
| T2  | Double spend                                   | NullifierRegistry spend-once + early check                                     | `PrivacyPool.t.sol` replay tests; invariant   | ✅                                                  |
| T3  | Proof replay on another chain/pool             | `context` binds scope(chainId, pool, asset), recipient, maxFee                 | tamper tests; scope unit tests                | ✅                                                  |
| T4  | Front-running changes recipient                | Recipient inside `context`                                                     | `test_rejectsTamperedOrUnboundWithdrawals`    | ✅                                                  |
| T5  | Public input ≥ field (aliasing)                | `_checkField` + verifier `checkField`                                          | `SignalOutOfField` test                       | ✅                                                  |
| T6  | Trusted-setup toxic waste                      | **Dev keys are single-party and insecure**                                     | —                                             | ❌ ceremony required                                |
| T7  | Reentrancy via token hooks                     | `nonReentrant`, CEI ordering                                                   | `test_blocksReentrantTokens`                  | ✅                                                  |
| T8  | Fee-on-transfer / rebasing tokens              | Balance-delta check                                                            | `test_rejectsFeeOnTransferTokens`             | ✅ (rebasing: not listed by policy)                 |
| T9  | Admin confiscation                             | No such function; ABI guard test                                               | `sdk.test.ts` admin-surface guard             | ✅                                                  |
| T10 | Admin abuse of config                          | Constant caps (fee ≤ 0.5%), timelock roles, events                             | FeeManager fuzz + invariant                   | ✅                                                  |
| T11 | Guardian pauses forever                        | Deposits-only, ≤ 3 days, 1-day cooldown                                        | fuzz + invariant                              | ✅                                                  |
| T12 | Malicious ASP excludes users                   | Ragequit always available to the depositor                                     | `test_withdrawsAndRagequitWorkWhilePaused`    | ✅ (privacy loss accepted)                          |
| T13 | Root-history overflow                          | 64 state roots, 32 ASP roots                                                   | root-history tests                            | ✅                                                  |
| T14 | Verification gas / chain incompatibility       | Per-chain verifier probe                                                       | verifier-probe evidence (12/12 mainnets)      | ✅ (Polygon gas +53% noted)                         |
| T15 | Wrong RPC / chain                              | chainId checks in probe, SDK, indexer, UI banner                               | tests in each package                         | ✅                                                  |
| T16 | Secrets leaked via logs/URLs/analytics         | No secrets reach backend; API logs no IPs/headers                              | API tests; review                             | ⚠️ client-side note storage not built yet           |
| T17 | Timing / amount correlation                    | Documented; partial withdrawals help                                           | —                                             | ⚠️ accepted limitation                              |
| T18 | Malicious frontend build / dependencies        | Pins, lockfile, release-age policy, native scripts disabled, audit + overrides | `docs/security/DEPENDENCY_AUDIT.md`           | ⚠️ 2 accepted advisories; no reproducible build yet |
| T19 | Reorgs                                         | Indexer reads only `finalized`                                                 | indexer integration test                      | ✅                                                  |
| T20 | ZKsync differences                             | Flagged; no native deployment path                                             | —                                             | ❌ open (excluded until built)                      |
| T21 | Signature replay                               | No meta-transactions or signatures in v1                                       | —                                             | ✅ n/a                                              |
| T22 | Backend DoS / scraping                         | Rate limit, bounded page size, 1 KB body limit                                 | API tests                                     | ✅                                                  |
| T23 | Return-bomb / gas griefing via token or oracle | `BoundedCall` copies ≤ 32 bytes with a gas cap                                 | `test_returnBombCostIsBounded`, oracle tests  | ✅                                                  |
| T24 | Sanctions oracle outage                        | Fails closed (deposits revert); exits unaffected                               | `test_screeningFailsClosed`                   | ✅                                                  |
| T25 | Unsolicited ETH inflating accounting           | Accounting via `totalValue`, not balance                                       | `test_unsolicitedFundsDoNotInflateAccounting` | ✅                                                  |

## Static analysis

Slither 0.11.3 (`docs/security/slither-2026-12-13.txt`): 2 Low findings, both `block.timestamp` comparisons in
EmergencyPauseManager — accepted (day-scale durations). Foundry lint: 0 warnings (justified suppressions inline).

## Known limitations

- Deposit costs ~1.05M gas (20 external Poseidon library calls). Acceptable on L2s; expensive on L1.
- No relayer: withdrawing to a fresh address requires that address (or another) to pay gas, which can link activity.
- The anonymity set is the approved association set, smaller than the pool.
- Ragequit is public by design.
- Public RPCs observe users' IPs and queries.
- Nothing is audited; development verifier keys are insecure.
