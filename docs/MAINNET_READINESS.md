# Mainnet Readiness (Phase 9) — GATED

**Status: NOT READY.** None of the external gates below has been passed. This checklist exists so the gates
are explicit; it is not a plan to skip them.

| #   | Gate                                                                                                   | Owner                  | Status                          |
| --- | ------------------------------------------------------------------------------------------------------ | ---------------------- | ------------------------------- |
| 1   | Independent smart-contract audit (scope: `contracts/` excl. tests) with all High/Medium findings fixed | External auditor       | ❌ Not started                  |
| 2   | Independent cryptographic review of circuits, SPEC.md and witness generation                           | External cryptographer | ❌ Not started                  |
| 3   | Multi-party Phase-2 trusted setup ceremony; dev keys and verifiers replaced                            | Project + community    | ❌ Not started                  |
| 4   | Legal and compliance review per launch jurisdiction (sanctions, money-transmission, privacy law)       | Counsel                | ❌ Not started                  |
| 5   | ASP operating policy published (criteria, appeals, data handling)                                      | Project                | ❌ Not started                  |
| 6   | Successful testnet operation ≥ 4 weeks on each launch chain incl. incident drill                       | Project                | ❌ No testnet deployment yet    |
| 7   | Bug bounty live                                                                                        | Project                | ❌                              |
| 8   | Operational readiness: dedicated RPCs, monitoring on-call, runbooks rehearsed                          | Ops                    | ⚠️ Tooling exists, not operated |
| 9   | Timelock + multisig role holders deployed and documented per chain                                     | Project                | ❌                              |
| 10  | Deposit gas optimisation reviewed (currently ~1.05M gas per deposit)                                   | Engineering            | ⚠️ Known issue                  |
| 11  | ZKsync Era native (zksolc) deployment path built and tested, or ZKsync excluded                        | Engineering            | ❌                              |
| 12  | Verifier licensing reviewed (snarkjs Groth16 template is GPL-3.0)                                      | Counsel                | ❌                              |

`Deploy.s.sol` refuses mainnet chain ids unless `ALLOW_MAINNET=true` is set explicitly.
