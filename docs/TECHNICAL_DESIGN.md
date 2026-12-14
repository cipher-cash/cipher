# Technical Design Document

> v0.2 — 2026-12-13. Implemented in `contracts/`, `circuits/`, `packages/`, `services/`. Where this document
> and `circuits/specifications/SPEC.md` differ (sections 3–4: public inputs, context, hashing), **SPEC.md is
> authoritative**. Nothing here is audited.

## 1. Contract system (Phase 2+)

| Contract                             | Responsibility                                                 | Privileged functions                                      | Mutability     |
| ------------------------------------ | -------------------------------------------------------------- | --------------------------------------------------------- | -------------- |
| `AccessControlManager`               | Single source of roles (OZ `AccessControlDefaultAdminRules`)   | grant/revoke via timelock                                 | immutable      |
| `ProtocolRegistry`                   | Points to the current set of module addresses for this chain   | `setModule` (TIMELOCK_ROLE)                               | immutable code |
| `NetworkRegistry`                    | On-chain record of chain id + deployment metadata (self-check) | none after init                                           | immutable      |
| `AssetRegistry`                      | Allowed assets, decimals, per-deposit cap, pool cap            | `listAsset`, `setCaps` (ASSET_MANAGER_ROLE, timelocked)   | immutable code |
| `VerifierRegistry`                   | Maps `(circuitId, version)` → verifier address; append-only    | `registerVerifier` (TIMELOCK_ROLE)                        | append-only    |
| `MerkleTreeManager`                  | Incremental Poseidon tree, root history ring buffer            | none (called by pool)                                     | immutable      |
| `NullifierRegistry`                  | Spent nullifier set                                            | none (called by pool)                                     | immutable      |
| `PrivacyPoolCore`                    | Deposit / withdraw / ragequit per asset                        | none over user funds                                      | immutable      |
| `FeeManager`                         | Protocol fee ≤ hard cap (e.g. 50 bps, constant)                | `setFee` within cap (FEE_MANAGER_ROLE, timelocked)        | immutable code |
| `EmergencyPauseManager`              | Pauses **deposits only**; auto-expires                         | `pause` (GUARDIAN_ROLE), `unpause`                        | immutable      |
| `CompliancePolicyManager`            | Deposit screening hook, ASP root registry                      | `setScreeningOracle`, `publishAssociationRoot` (ASP_ROLE) | immutable code |
| `ProtocolEvents` (`IProtocolEvents`) | Canonical event definitions for indexers                       | —                                                         | interface      |

Rules enforced in code review and tests:

- Checks-effects-interactions; `nonReentrant` on every external state-changing entry point.
- `SafeERC20` only; balance-delta accounting on deposit to reject fee-on-transfer/rebasing tokens.
- No function transfers a user's deposit anywhere except: their own withdrawal (proof) or their
  ragequit (to the original depositor). There is no admin sweep.
- Pause blocks deposits; withdrawals and ragequit can never be paused.
- All roles and their holders are listed in `docs/ROLES.md` (Phase 2) and emitted as events.

## 2. Deposit / withdrawal flow

```
Deposit:  user → screening hook (CompliancePolicyManager) → amount ≤ cap, poolTVL + amount ≤ poolCap
          → commitment = Poseidon(nullifier, secret, asset, amount)  (computed client-side)
          → MerkleTreeManager.insert(commitment) → event Deposited(commitment, leafIndex, depositor)

Withdraw: client builds proof π for public inputs (see §3)
          → root ∈ rootHistory, associationRoot ∈ approvedRoots, nullifierHash unused
          → Verifier.verify(π, publicInputs) → mark nullifier spent → transfer to recipient − fee

Ragequit: original depositor proves knowledge of the commitment preimage (no anonymity)
          → funds return to the depositor address recorded at deposit
```

## 3. Circuit specification outline **[spec pending — Phase 3]**

Proof system: Groth16 on BN254 (snarkjs). PLONK (no per-circuit ceremony, ~2× verify gas,
larger proofs) is evaluated in Phase 3; decision recorded in `circuits/specifications/DECISION.md`.

Withdrawal circuit public inputs (all field elements, bound by the verifier):

| Input             | Meaning                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `root`            | Commitment tree root (must be in the on-chain root history)                                                                                             |
| `associationRoot` | ASP-approved subset root                                                                                                                                |
| `nullifierHash`   | `Poseidon(nullifier)` — prevents double spend                                                                                                           |
| `withdrawnAmount` | Amount being withdrawn (partial withdrawals produce a change commitment)                                                                                |
| `newCommitment`   | Change note commitment                                                                                                                                  |
| `contextHash`     | `keccak(chainId, pool, recipient, fee, asset) mod p` — binds the proof to this chain, pool and recipient; prevents front-running and cross-chain replay |

Private witness: `nullifier`, `secret`, `value`, `pathElements[depth]`, `pathIndices[depth]`,
association path, change-note secrets.

Before any circuit code: formal spec, public/private definitions, threat model, test vectors
generated by an independent implementation (circomlibjs + a second Poseidon implementation),
and verification strategy (property tests + constraint-count review + `circomspect`).

Trusted setup: Phase 2 ceremony per circuit on top of a public Powers-of-Tau; transcript and
contribution hashes published. **No production keys until the ceremony is completed and reviewed.**

## 4. Hashing and tree parameters **[spec pending — Phase 3]**

- Poseidon over BN254 scalar field, parameters from circomlib (t = 3 for 2-to-1 nodes).
- Tree depth 20–24 (decided by gas measurement); root history size ≥ 64.
- Field-range checks on every public input in the verifier adapter (`< SNARK_SCALAR_FIELD`).

## 5. Compliance controls and their privacy cost

| Control                     | What it does                                                   | Privacy implication                                                                   |
| --------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Deposit screening           | Rejects deposits from addresses on a configured sanctions list | Depositor address is public anyway; screening adds an oracle dependency               |
| Association sets            | Withdrawal proves membership in an ASP-approved subset         | Anonymity set shrinks to the approved subset; ASP learns nothing about the withdrawer |
| Per-deposit / pool caps     | Bounds value in each pool                                      | Limits large-value use; may fragment anonymity sets                                   |
| Ragequit                    | Excluded deposits exit publicly to origin                      | Ragequitting deanonymizes that deposit by design                                      |
| Optional viewing disclosure | User may export a proof of their own history to an auditor     | User-controlled; never required by the protocol                                       |

No compliance claim is universal. Each deployment needs jurisdiction-specific legal review.

## 6. Backend (Phase 4)

Node.js + TypeScript, Postgres (events, health, audit log), Redis (rate limiting, short TTL).
Indexer reads at the `finalized` tag (fallback depth per chain from chain-config). APIs are
read-only and public; admin endpoints (if any) require RBAC and are logged append-only.
IP addresses are not persisted.

## 7. Frontend (Phase 5)

Next.js App Router, Tailwind v4, design tokens in `apps/web/src/app/globals.css`
(see `docs/DESIGN_SYSTEM.md`). Wallets via wagmi + RainbowKit — **note:** RainbowKit 2.2.x
requires wagmi `^2.9`, so the stack pins wagmi 2.x, not 3.x (see `docs/DEPENDENCIES.md`).
Proof generation runs in a Web Worker; witnesses are never sent over the network.

## 8. Key management for deployments

No private keys in env files or CI. Deployers use hardware wallets or encrypted
`cast wallet` keystores. Admin roles are held by multisigs behind a timelock; role holders are
published per chain in the deployment manifest.

## 9. Assumptions (documented, not verified)

1. Public RPC behaviour at probe time reflects the chain's EVM (see `CHAIN_COMPATIBILITY.md`).
2. viem's chain definitions are correct for chain id / explorer / currency. One known
   discrepancy: the ZKsync Sepolia default RPC reported chain id 312, not 300 (2026-12-12).
3. circomlib Poseidon parameters are the intended, reviewed ones.
4. An Association Set Provider process can be operated with published criteria (Phase 7 design).
