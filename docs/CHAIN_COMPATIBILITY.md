# Chain Compatibility Matrix

Source of truth: `packages/chain-config/src/networks.ts` (policy + documented flags) and
`packages/chain-config/src/evidence/*.json` (recorded probe output).

## How compatibility is established

| Level        | Meaning                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `documented` | The chain's documentation claims support. Not verified by CIPHER.                                                |
| `unverified` | Unclear, partial, or recently changed. Must be probed.                                                           |
| Probe ✅     | A read-only `eth_call` against a public RPC executed the opcode/precompile and returned the expected result.     |
| Deployed ✅  | A CIPHER testnet deployment passed its post-deploy checks. **Sepolia, Base, OP, Arbitrum, Unichain, Ink, Zora.** |

Re-run: `pnpm --filter @cipher-protocol/chain-config probe testnet` (or `mainnet`, or chain ids).
The probe checks `eth_chainId`, `ecAdd(0x06)` and `ecMul(0x07)` against a locally computed 2·G,
`ecPairing(0x08)` on empty input, `PUSH0`, and `TSTORE/TLOAD`.

## Matrix (probe run 2026-12-14T03:19Z)

| Network           | Mainnet id | Testnet id                              | Execution      | Mainnet probe           | Testnet probe                           | Fee model     |
| ----------------- | ---------- | --------------------------------------- | -------------- | ----------------------- | --------------------------------------- | ------------- |
| Ethereum          | 1          | 11155111 (Sepolia)                      | EVM-equivalent | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Base              | 8453       | 84532 (Base Sepolia)                    | EVM-equivalent | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Arbitrum One      | 42161      | 421614 (Arbitrum Sepolia)               | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| OP Mainnet        | 10         | 11155420 (OP Sepolia)                   | EVM-equivalent | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Polygon PoS       | 137        | 80002 (Polygon Amoy)                    | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| BNB Chain         | 56         | 97 (BNB Smart Chain Testnet)            | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Avalanche C-Chain | 43114      | 43113 (Avalanche Fuji)                  | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Linea             | 59144      | 59141 (Linea Sepolia Testnet)           | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Scroll            | 534352     | 534351 (Scroll Sepolia)                 | EVM-compatible | ✅ all 5                | ⚠️ HTTP request failed.                 | + L1 data fee |
| Mantle            | 5000       | 5003 (Mantle Sepolia Testnet)           | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Robinhood Chain   | 4663       | 46630 (Robinhood Chain Testnet)         | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| ZKsync Era        | 324        | 300 (ZKsync Sepolia Testnet)            | **Custom VM**  | ✅ all 5                | ⚠️ RPC reported chain 312, expected 300 | zkSync        |
| Unichain          | 130        | 1301 (Unichain Sepolia)                 | EVM-equivalent | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Ink               | 57073      | 763373 (Ink Sepolia)                    | EVM-equivalent | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Zora              | 7777777    | 999999999 (Zora Sepolia)                | EVM-equivalent | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Gnosis            | 100        | 10200 (Gnosis Chiado)                   | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Blast             | 81457      | 168587773 (Blast Sepolia)               | EVM-compatible | ⚠️ HTTP request failed. | ⚠️ HTTP request failed.                 | + L1 data fee |
| Celo              | 42220      | 11142220 (Celo Sepolia Testnet)         | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Manta Pacific     | 169        | 3441006 (Manta Pacific Sepolia Testnet) | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| ApeChain          | 33139      | 33111 (Curtis)                          | EVM-compatible | ✅ all 5                | ✅ all 5                                | + L1 data fee |
| Berachain         | 80094      | 80069 (Berachain Bepolia)               | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Monad             | 143        | 10143 (Monad Testnet)                   | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| HyperEVM          | 999        | 998 (Hyperliquid EVM Testnet)           | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Kaia              | 8217       | 1001 (Kairos Testnet)                   | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Ronin             | 2020       | 202601 (Ronin Saigon Testnet)           | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |
| Cronos            | 25         | 338 (Cronos Testnet)                    | EVM-compatible | ✅ all 5                | ✅ all 5                                | EIP-1559      |

### Findings that need action

1. **ZKsync Sepolia RPC mismatch.** `https://sepolia.era.zksync.dev` (viem's default for chain 300)
   returned `eth_chainId = 0x138` (312). Either the endpoint now serves a different network or
   viem's mapping is stale. Do not "fix" by changing the chain id; resolve against ZKsync's
   official docs before Phase 8 and set `CIPHER_RPC_300` accordingly.
2. **Scroll Sepolia RPC** returned Cloudflare 526 twice. Likely operator-side; re-probe and
   configure a dedicated RPC.
3. ~~Empty-input `ecPairing` is a weak check.~~ Superseded by the real verifier probe below.
4. **Blast RPC unreachable.** viem's default Blast mainnet and Sepolia RPCs failed (HTTP) on 2026-12-14;
   no evidence either way — re-probe with a dedicated RPC before any rollout.
5. **Verifier gas outliers.** Monad (~1.13M) and HyperEVM (~2.23M) estimate far above the ~253k seen
   elsewhere; Kaia estimates ~37k, far below. These networks price precompiles differently — measure
   real deployments before setting fees or gas limits there.
6. **viem metadata.** viem flags HyperEVM mainnet (chain 999) as `testnet: true`; the registry
   classifies it as mainnet (documented exception in the registry test).
7. **ZKsync probes use raw EVM init code.** Passing them suggests EVM-bytecode execution is
   available, but CIPHER contracts for ZKsync will still be compiled with zksolc and tested separately.

## Groth16 verifier probe (2026-12-14)

`node scripts/verifier-probe.mjs <testnet|mainnet>` injects the compiled `WithdrawVerifier` runtime bytecode
via `eth_call` state override, then verifies a real withdraw proof (must return `true`) and a tampered proof
(must return `false`) **on each chain's own node**. No deployment, no funds. Evidence:
`packages/chain-config/src/evidence/verifier-probe-2026-12-14-*.json`.

| Network           | Mainnet                 | Est. gas  | Testnet                   | Est. gas  |
| ----------------- | ----------------------- | --------- | ------------------------- | --------- |
| Ethereum          | ✅                      | 252,769   | ✅                        | 246,746   |
| Base              | ✅                      | 252,769   | ✅                        | 252,794   |
| Arbitrum One      | ✅                      | 253,687   | ✅                        | 534,697   |
| OP Mainnet        | ✅                      | 252,769   | ✅                        | 252,794   |
| Polygon PoS       | ✅                      | 386,260   | ✅                        | 386,285   |
| BNB Chain         | ✅                      | 252,769   | ✅                        | 252,794   |
| Avalanche C-Chain | ✅                      | 252,769   | ✅                        | 252,794   |
| Linea             | ✅                      | 252,769   | ✅                        | 252,794   |
| Scroll            | ✅                      | n/a       | ⚠️ HTTP request failed.   | —         |
| Mantle            | ✅                      | 252,769   | ✅                        | 252,794   |
| Robinhood Chain   | ✅                      | 253,285   | ✅                        | 449,611   |
| ZKsync Era        | ✅                      | n/a       | ⚠️ RPC reported chain 312 | —         |
| Unichain          | ✅                      | 252,769   | ✅                        | 252,794   |
| Ink               | ✅                      | 252,769   | ✅                        | 252,794   |
| Zora              | ✅                      | 252,769   | ✅                        | 252,794   |
| Gnosis            | ✅                      | 252,769   | ✅                        | 252,794   |
| Blast             | ⚠️ HTTP request failed. | —         | ⚠️ HTTP request failed.   | —         |
| Celo              | ✅                      | 252,769   | ✅                        | 252,794   |
| Manta Pacific     | ✅                      | 252,769   | ✅                        | 252,794   |
| ApeChain          | ✅                      | 252,788   | ✅                        | 252,794   |
| Berachain         | ✅                      | 252,769   | ✅                        | 252,794   |
| Monad             | ✅                      | 1,128,473 | ✅                        | 1,128,497 |
| HyperEVM          | ✅                      | 2,229,434 | ✅                        | 2,229,458 |
| Kaia              | ✅                      | 37,160    | ✅                        | 37,220    |
| Ronin             | ✅                      | 252,769   | ✅                        | 252,794   |
| Cronos            | ✅                      | 249,621   | ✅                        | 249,645   |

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
