# Privileged Roles

Every role is held in the chain's `AccessControlManager` (OpenZeppelin `AccessControlDefaultAdminRules`).
Role IDs are `keccak256("cipher.role.<NAME>")` and defined in `contracts/access-control/CipherRoles.sol`.
Holders per chain are recorded in the deployment manifest and visible on-chain via `RoleGranted` events.

**No role can move, freeze, seize or redirect user deposits.** This is enforced by the absence of any
such function and checked in review and tests.

| Role                 | Contract(s)             | Powers                                          | Hard limits                                                                         | Expected holder                   |
| -------------------- | ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------- |
| `DEFAULT_ADMIN_ROLE` | AccessControlManager    | Grant / revoke all roles                        | Two-step transfer, delay ≥ 1 day (`MIN_ADMIN_DELAY`)                                | TimelockController ← multisig     |
| `REGISTRY_ADMIN`     | ProtocolRegistry        | Point module ids to contracts                   | Target must be a contract; pools pin dependencies, so existing pools are unaffected | Timelock                          |
| `ASSET_MANAGER`      | AssetRegistry           | List assets, set caps, enable/disable deposits  | Caps: `0 < maxDeposit ≤ poolCap`; disabling affects deposits only                   | Timelock                          |
| `VERIFIER_ADMIN`     | VerifierRegistry        | Register new verifier versions, mark deprecated | Append-only; versions strictly increase; entries never overwritten                  | Timelock                          |
| `FEE_MANAGER`        | FeeManager              | Set fee and recipient                           | Fee ≤ `MAX_FEE_BPS` = 50 (0.5%), constant                                           | Timelock                          |
| `COMPLIANCE_ADMIN`   | CompliancePolicyManager | Set / disable sanctions oracle                  | Oracle must be a contract; screening fails closed                                   | Timelock                          |
| `ASP`                | CompliancePolicyManager | Publish association-set roots                   | Root must be a non-zero field element; last 32 roots accepted                       | ASP multisig (published criteria) |
| `GUARDIAN`           | EmergencyPauseManager   | Pause / unpause **new deposits**                | ≤ 3 days per pause, 1-day cooldown, auto-expiry; exits never pausable               | Security multisig                 |
| `POOL`               | NullifierRegistry       | Mark nullifiers spent                           | Once per nullifier; field-range checked                                             | Pool contracts only               |

## Operational rules

- Timelock minimum delay for configuration roles: ≥ 48 hours on mainnet (deployment policy).
- Guardian actions publish an incident note; its hash is the `reasonHash` in `DepositsPaused`.
- Role changes are announced before the timelock executes them.
