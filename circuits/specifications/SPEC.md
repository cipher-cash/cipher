# CIPHER Circuit Specification v0.1

> Status: **draft, unaudited**. Development keys only (single-contributor local setup). Must not be used
> on mainnet. Supersedes the outline in docs/TECHNICAL_DESIGN.md section 3.

## 1. Notation and primitives

- Field: BN254 scalar field, `p = 21888242871839275222246405745257275088548364400416034343698204186575808495617`.
- `H(...)`: Poseidon over BN254 with circomlib parameters (`circomlib/circuits/poseidon.circom`), arity 1–3.
  Reference implementations: circomlibjs (`buildPoseidon`), poseidon-lite, and poseidon-solidity
  (`PoseidonT2/T3/T4`). All three are cross-checked against the vectors in `circuits/tests/vectors.json`.
- Merkle trees: binary, fixed depth `D = 20`, node = `H(left, right)`, empty leaf = `0`,
  `zero[0] = 0`, `zero[i+1] = H(zero[i], zero[i])`. Index bits are little-endian (bit 0 = leaf level).

## 2. Objects

| Object                | Definition                                                                          | Visibility                   |
| --------------------- | ----------------------------------------------------------------------------------- | ---------------------------- |
| `nullifier`, `secret` | Uniform random field elements chosen by the user                                    | private (device only)        |
| `precommitment`       | `H(nullifier, secret)`                                                              | sent at deposit (hides both) |
| `label`               | `keccak256(abi.encode(scope, depositNonce)) mod p`, assigned by the pool at deposit | public                       |
| `value`               | Amount in token base units, `< 2^128`                                               | public at deposit            |
| `commitment`          | `H(value, label, precommitment)` — computed **on-chain** at deposit                 | public (tree leaf)           |
| `nullifierHash`       | `H(nullifier)`                                                                      | public when spent            |
| `scope`               | `keccak256(abi.encode(chainId, poolAddress, asset)) mod p`                          | public constant per pool     |
| `context`             | `keccak256(abi.encode(scope, recipient, maxFeeBps)) mod p`                          | public, computed on-chain    |

The label is inherited by change notes, so association-set approval follows the original deposit.

## 3. Withdraw circuit (`withdraw.circom`, `Withdraw(20, 20)`)

**Public outputs** (signal order 0–1): `newCommitmentHash`, `existingNullifierHash`.
**Public inputs** (signal order 2–5): `withdrawnValue`, `stateRoot`, `associationRoot`, `context`.

**Private witness:** `label`, `existingValue`, `existingNullifier`, `existingSecret`, `newNullifier`,
`newSecret`, `stateSiblings[20]`, `stateIndex`, `aspSiblings[20]`, `aspIndex`.

**Constraints:**

1. `existingCommitment = H(existingValue, label, H(existingNullifier, existingSecret))`
2. `MerkleRoot(existingCommitment, stateSiblings, bits(stateIndex)) == stateRoot`
3. `MerkleRoot(label, aspSiblings, bits(aspIndex)) == associationRoot`
4. `existingValue < 2^128`, `withdrawnValue < 2^128`, `remaining = existingValue − withdrawnValue`, `remaining < 2^128`
   (together these force `withdrawnValue ≤ existingValue`; no field wrap-around)
5. `existingNullifierHash = H(existingNullifier)`
6. `newCommitmentHash = H(remaining, label, H(newNullifier, newSecret))`
7. `newNullifier ≠ existingNullifier` (via `IsZero(existingNullifier − newNullifier) == 0`)
8. `stateIndex < 2^20`, `aspIndex < 2^20` (Num2Bits)
9. `context` is bound with a non-linear constraint (`contextSquared = context * context`) so it cannot be
   optimised away; it is not otherwise used.

## 4. Commitment circuit (`commitment.circom`, used by ragequit)

**Public outputs:** `commitmentHash`, `nullifierHash`. **Public inputs:** `value`, `label`.
**Private:** `nullifier`, `secret`.
**Constraints:** `commitmentHash = H(value, label, H(nullifier, secret))`, `nullifierHash = H(nullifier)`,
`value < 2^128`.

## 5. On-chain checks (PrivacyPoolCore)

Withdraw: `stateRoot` ∈ last 64 state roots · `associationRoot` ∈ last 32 ASP roots · `context` equals the
on-chain recomputation for (`scope`, `recipient`, `maxFeeBps`) · current fee ≤ `maxFeeBps` ·
`withdrawnValue > 0` · every public signal `< p` · nullifier unspent → spend · Groth16 verifies ·
insert `newCommitmentHash` · transfer.

Ragequit: caller is the original depositor of `label` · `commitmentHash` was inserted by this pool ·
nullifier unspent → spend · proof verifies · transfer `value` to the caller. No fee, no anonymity.

## 6. Threat model (circuit-specific)

| Threat                                                  | Mitigation                                                                               |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Under-constrained signal lets prover choose outputs     | Every output is a deterministic hash of constrained inputs; circomspect + review         |
| Overspend via field wrap (`existing − withdrawn` mod p) | 128-bit range checks on existing, withdrawn and remaining (constraint 4)                 |
| Double spend with a different nullifier encoding        | Nullifier hashes range-checked `< p` on-chain; `H` is injective on the field in practice |
| Replay across chain / pool / recipient                  | `context` includes scope (chainId, pool, asset) and recipient                            |
| Front-running changes recipient or fee                  | Recipient and `maxFeeBps` are inside `context`                                           |
| Change note re-uses spent nullifier                     | Constraint 7                                                                             |
| Bypassing ASP via fake label                            | Label is inside the commitment that is proven in the state tree; the pool computed it    |
| Merkle index > depth (aliasing)                         | Num2Bits(20) on indices                                                                  |
| Trusted setup compromise                                | Dev keys are single-party and **insecure**; production requires an MPC ceremony          |

## 7. Test vectors and verification strategy

1. `circuits/tests/vectors.json` — Poseidon(1..3) outputs, zero-tree roots, sample commitments; generated
   by circomlibjs and asserted equal to poseidon-lite (TypeScript) and poseidon-solidity (Foundry).
2. Circuit tests (`circuits/tests/*.test.ts`): valid proofs verify; witness generation fails for wrong root,
   wrong ASP root, overspend, `withdrawn = existing + 1`, reused nullifier, wrong secret.
3. Foundry tests verify proofs produced by snarkjs through the generated Solidity verifier and the pool.
4. Before audit: circomspect static analysis, constraint-count review, independent re-implementation of
   the witness generator.

## 8. Proof system choice

Groth16 (BN254): ~200k–260k verification gas, 3 group elements per proof, per-circuit trusted setup.
PLONK (snarkjs): universal setup (no per-circuit ceremony), roughly 2× verification gas and larger proofs.
**Decision for v0.1:** Groth16, because verification gas dominates on L1 and the circuits are expected to be
stable; the per-circuit ceremony is scheduled before any mainnet readiness review. Revisit if circuits change
frequently.
