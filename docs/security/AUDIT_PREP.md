# Audit Preparation Package

## Scope

| Area                | Files                                                                                            | Size                                            |
| ------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Solidity            | `contracts/{access-control,core,registry,interfaces}/*.sol`, `contracts/verifier/IVerifiers.sol` | ~700 SLOC                                       |
| Generated verifiers | `contracts/verifier/{Withdraw,Commitment}Verifier.sol` (snarkjs template)                        | review template + keys                          |
| Circuits            | `circuits/src/{withdraw,commitment,merkle}.circom`                                               | ~24k constraints (withdraw), ~1.7k (commitment) |
| Spec                | `circuits/specifications/SPEC.md`                                                                | —                                               |
| Client crypto       | `packages/crypto/src` (note derivation, Merkle, input builders)                                  | —                                               |

Out of scope: frontend, backend services, deployment scripts (reviewed separately).

## Key properties to verify

1. No path transfers pool funds except withdraw (proof-bound recipient), ragequit (original depositor) and fee.
2. A note can be spent at most once; change notes cannot exceed the spent value (no field wrap).
3. Proofs cannot be replayed across chains, pools, recipients or fee bounds.
4. Pausing never blocks exits; guardian powers are time-bounded.
5. Solidity Poseidon/Merkle ≡ circuit Poseidon/Merkle ≡ client implementation.

## How to run everything

```bash
pnpm install && pnpm build
forge test                               # 58 unit/fuzz/invariant tests
FOUNDRY_PROFILE=zk forge test            # 11 end-to-end tests with real Groth16 proofs (FFI)
pnpm --filter @cipher-protocol/crypto test:circuits
pnpm -r test && pnpm -r --filter "./{packages,services}/**" test:integration   # needs anvil
```

## Known issues (already identified)

See `docs/THREAT_MODEL.md` (status ⚠️/❌) and `docs/MAINNET_READINESS.md`. Notably: insecure dev setup keys,
~1.05M gas deposits, no ZKsync native path, GPL-3.0 verifier template, two accepted dependency advisories.
