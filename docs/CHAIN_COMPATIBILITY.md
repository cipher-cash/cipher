# Chain Compatibility Matrix

Source of truth: `packages/chain-config/src/networks.ts` (policy + documented flags) and
`packages/chain-config/src/evidence/*.json` (recorded probe output).

## How compatibility is established

| Level        | Meaning                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| `documented` | The chain's documentation claims support. Not verified by CIPHER.                                            |
| `unverified` | Unclear, partial, or recently changed. Must be probed.                                                       |
| Probe ✅     | A read-only `eth_call` against a public RPC executed the opcode/precompile and returned the expected result. |
| Deployed ✅  | A CIPHER testnet deployment passed its verifier test. **None yet.**                                          |

Re-run: `pnpm --filter @cipher-protocol/chain-config probe testnet` (or `mainnet`, or chain ids).
The probe checks `eth_chainId`, `ecAdd(0x06)` and `ecMul(0x07)` against a locally computed 2·G,
`ecPairing(0x08)` on empty input, `PUSH0`, and `TSTORE/TLOAD`.

## Matrix (probe run 2026-12-12T20:04Z)

| Network           | Mainnet id | Testnet id         | Execution             | Mainnet probe   | Testnet probe                               | Fee model     | Notes                                                                      |
| ----------------- | ---------- | ------------------ | --------------------- | --------------- | ------------------------------------------- | ------------- | -------------------------------------------------------------------------- |
| Ethereum          | 1          | 11155111 (Sepolia) | EVM-equivalent        | ✅ all 5        | ✅ all 5                                    | EIP-1559      | Reference                                                                  |
| Base              | 8453       | 84532              | EVM-equivalent        | ✅              | ✅                                          | + L1 data fee | OP Stack                                                                   |
| Arbitrum One      | 42161      | 421614             | EVM-compatible        | ✅              | ✅                                          | + L1 data fee | `block.number` ≈ L1 block                                                  |
| OP Mainnet        | 10         | 11155420           | EVM-equivalent        | ✅              | ✅                                          | + L1 data fee | OP Stack                                                                   |
| Polygon PoS       | 137        | 80002 (Amoy)       | EVM-compatible        | ✅              | ✅                                          | EIP-1559      | Conservative reorg depth                                                   |
| BNB Chain         | 56         | 97                 | EVM-compatible        | ✅              | ✅                                          | EIP-1559      | viem default RPC is a 3rd-party gateway                                    |
| Avalanche C-Chain | 43114      | 43113 (Fuji)       | EVM-compatible        | ✅              | ✅                                          | EIP-1559      | Opcode set follows Avalanche upgrades                                      |
| Linea             | 59144      | 59141              | EVM-compatible        | ✅              | ✅                                          | EIP-1559      | Prover limits may reject heavy tx — measure verifier                       |
| Scroll            | 534352     | 534351             | EVM-compatible        | ✅              | ⚠️ RPC unreachable (HTTP 526)               | + L1 data fee | Historic ecPairing input limit; Groth16 needs 4 pairs — test real verifier |
| Mantle            | 5000       | 5003               | EVM-compatible        | ✅              | ✅                                          | + L1 data fee | Gas token MNT; gas units differ                                            |
| Robinhood Chain   | 4663       | 46630              | EVM-compatible        | ✅              | ✅                                          | + L1 data fee | Arbitrum Orbit; wallet support TBD                                         |
| ZKsync Era        | 324        | 300                | **Custom VM (EraVM)** | ✅ (EVM probes) | ❌ RPC reported chain **312**, expected 300 | zkSync        | zksolc, different CREATE2                                                  |

### Findings that need action

1. **ZKsync Sepolia RPC mismatch.** `https://sepolia.era.zksync.dev` (viem's default for chain 300)
   returned `eth_chainId = 0x138` (312). Either the endpoint now serves a different network or
   viem's mapping is stale. Do not "fix" by changing the chain id; resolve against ZKsync's
   official docs before Phase 8 and set `CIPHER_RPC_300` accordingly.
2. **Scroll Sepolia RPC** returned Cloudflare 526 twice. Likely operator-side; re-probe and
   configure a dedicated RPC.
3. ~~Empty-input `ecPairing` is a weak check.~~ Superseded by the real verifier probe below.
4. **ZKsync probes use raw EVM init code.** Passing them suggests EVM-bytecode execution is
   available, but CIPHER contracts for ZKsync will still be compiled with zksolc and tested separately.

## Groth16 verifier probe (2026-12-13)

`node scripts/verifier-probe.mjs <testnet|mainnet>` injects the compiled `WithdrawVerifier` runtime bytecode
via `eth_call` state override, then verifies a real withdraw proof (must return `true`) and a tampered proof
(must return `false`) **on each chain's own node**. No deployment, no funds. Evidence:
`packages/chain-config/src/evidence/verifier-probe-2026-12-13-*.json`.

| Network         | Mainnet                | Est. gas                                  | Testnet             | Est. gas |
| --------------- | ---------------------- | ----------------------------------------- | ------------------- | -------- |
| Ethereum        | ✅ verified            | 252,806                                   | ✅ verified         | 246,734  |
| Base            | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Arbitrum One    | ✅                     | 253,735                                   | ✅                  | 252,781  |
| OP Mainnet      | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Polygon PoS     | ✅                     | **386,297**                               | ✅                  | 386,273  |
| BNB Chain       | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Avalanche       | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Linea           | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Scroll          | ✅                     | n/a (override unsupported in estimateGas) | ⚠️ RPC unreachable  | —        |
| Mantle          | ✅                     | 252,806                                   | ✅                  | 252,781  |
| Robinhood Chain | ✅                     | 252,806                                   | ✅                  | 252,781  |
| ZKsync Era      | ✅ (EVM bytecode path) | n/a                                       | ❌ RPC chain id 312 | —        |

Notes: gas is `eth_estimateGas` of the verification call alone (units, not cost). Polygon's ~53% higher figure
needs investigation before Polygon rollout (precompile pricing). The probe proves the verifier logic and
precompiles behave correctly; it does not prove a full deployment works (see DEPLOYMENT.md).

## Per-chain gas

Proof-verification gas will be measured per chain in Phase 3/8. Never reuse gas numbers across
chains (Mantle and ZKsync gas units are not comparable with Ethereum's).

## Unsupported / deferred features

| Feature                             | Status                                                                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Same contract address on all chains | Not assumed. ZKsync derives addresses differently.                                                                                 |
| Cross-chain private transfers       | Out of scope.                                                                                                                      |
| Native Poseidon precompile          | Not available on any target; Poseidon is computed in Solidity.                                                                     |
| Transient-storage reentrancy guard  | Probed OK on all reachable chains, but contracts use the storage-based `ReentrancyGuard` until each target is deployment-verified. |
