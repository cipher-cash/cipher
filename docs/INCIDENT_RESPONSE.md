# Incident Response

## Severity

| Level | Examples                                                                 | Target response                     |
| ----- | ------------------------------------------------------------------------ | ----------------------------------- |
| SEV-1 | Suspected forged proof, unexpected outflow, verifier bug, key compromise | Immediate: pause deposits, page all |
| SEV-2 | RPC/indexer outage, monitoring blind spot, ASP malfunction               | < 4 h                               |
| SEV-3 | Fee/config mistake, documentation error                                  | Next business day                   |

## Levers (and their limits)

| Lever                                 | Who                      | Effect                                                                    | Limit                                                       |
| ------------------------------------- | ------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `pauseDeposits(duration, reasonHash)` | Guardian                 | Blocks new deposits                                                       | ≤ 3 days, 1-day cooldown; withdrawals and ragequit continue |
| `setDepositsEnabled(asset, false)`    | Timelock (ASSET_MANAGER) | Long-term deposit stop per asset                                          | Timelock delay applies                                      |
| `setCaps`                             | Timelock                 | Reduce exposure                                                           | Cannot affect existing deposits                             |
| Stop publishing ASP roots             | ASP                      | New withdrawals need a known root; old roots expire after 32 publications | Ragequit still works                                        |
| Frontend banner / take-down           | Operators                | Warn users                                                                | Contracts remain usable directly                            |

There is deliberately **no** lever to freeze or move user funds.

## SEV-1 playbook

1. Guardian pauses deposits with `reasonHash = keccak256(<public incident note>)`.
2. Confirm the monitoring alert fired (`protocol.paused`); open an incident channel.
3. Preserve evidence: tx hashes, blocks, indexer snapshot. Do not modify the indexer DB.
4. Assess: is the issue in circuits/verifier (all chains share them) or chain-specific?
5. If the verifier is affected: pause on **every** chain; stop ASP publications; publish guidance to ragequit.
6. Communicate publicly within 24 h. Never ask users for secrets.
7. Fix → new verifier version (append-only registry) → new pool → migration guidance. No in-place upgrade exists.
8. Post-mortem within 7 days.

## Drill record

| Date       | Environment                                                     | Scenario                                    | Result                             |
| ---------- | --------------------------------------------------------------- | ------------------------------------------- | ---------------------------------- |
| 2026-12-13 | Local anvil (automated, `services/monitoring/test/integration`) | Guardian pause → alert → unpause → resolved | ✅ alert fired once, resolved once |
