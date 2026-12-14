# Circuits

| File                     | Purpose                                                                          |
| ------------------------ | -------------------------------------------------------------------------------- |
| `src/withdraw.circom`    | `Withdraw(20, 20)` — spend a note, prove ASP membership, create a change note    |
| `src/commitment.circom`  | `CommitmentProof()` — preimage proof used by ragequit                            |
| `src/merkle.circom`      | Fixed-depth Poseidon Merkle root with range-checked index                        |
| `specifications/SPEC.md` | Formal specification, public/private inputs, threat model, verification strategy |
| `tests/vectors.json`     | Reference vectors (circomlibjs), checked by TypeScript and Solidity tests        |
| `artifacts/dev/`         | **INSECURE** development proving/verification keys (single-party setup)          |
| `scripts/compile.mjs`    | Compile circuits into `build/`                                                   |
| `scripts/dev-setup.mjs`  | Regenerate dev keys **and** `contracts/verifier/*Verifier.sol` together          |
| `scripts/prove.mjs`      | Proof generator used by Foundry FFI tests                                        |

```bash
pnpm build:circuits        # circom 2.2.3 required
pnpm test:circuits         # soundness tests
pnpm test:zk               # on-chain verification with real proofs
```

Regenerating dev keys changes the verifier contracts; commit both together. Production keys must come from a
multi-party Phase 2 ceremony — never from `dev-setup.mjs`.
