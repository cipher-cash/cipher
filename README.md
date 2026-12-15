<p align="center">
  <img src="docs/assets/banner.jpg" alt="CIPHER — Privacy, proven. Zero-knowledge privacy protocol for EVM networks." width="100%" />
</p>

<p align="center">
  <img alt="Status: pre-audit" src="https://img.shields.io/badge/status-pre--audit-e3b873?style=flat-square&labelColor=222831" />
  <img alt="Networks: 7 testnets" src="https://img.shields.io/badge/networks-7%20testnets-948979?style=flat-square&labelColor=222831" />
  <img alt="Proofs: Groth16 BN254" src="https://img.shields.io/badge/proofs-groth16%20%C2%B7%20bn254-dfd0b8?style=flat-square&labelColor=222831" />
  <img alt="Solidity 0.8.28" src="https://img.shields.io/badge/solidity-0.8.28-393e46?style=flat-square&labelColor=222831" />
  <a href="https://x.com/ciphercash_fi"><img alt="X @ciphercash_fi" src="https://img.shields.io/badge/@ciphercash__fi-follow-dfd0b8?style=flat-square&logo=x&logoColor=dfd0b8&labelColor=222831" /></a>
</p>

<p align="center">
  <a href="https://ciphercash.finance">Website</a> ·
  <a href="https://ciphercash.finance/docs">Docs</a> ·
  <a href="https://x.com/ciphercash_fi">X (Twitter)</a>
</p>

# CIPHER Protocol

**Universal EVM Privacy Infrastructure** — pre-audit, testnet-first, **deployed on 7 testnets only**.

> ⚠️ Nothing in this repository has been independently audited. Verifier keys come from an **insecure
> development setup**. Contracts are deployed on **testnets** only — none on any mainnet.
> Do not use with real funds.

CIPHER is a non-custodial, bounded privacy pool for EVM networks. Withdrawals prove in zero knowledge that a
note exists in the pool **and** that its deposit belongs to an approved association set; deposits are screened
and capped; depositors can always exit publicly (ragequit); no role can move user funds.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [circuits/specifications/SPEC.md](circuits/specifications/SPEC.md).

## Status

| Component                           | State                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `contracts/`                        | ✅ 10 contracts + generated Groth16 verifiers; 58 unit/fuzz/invariant + 11 ZK end-to-end tests                             |
| `circuits/`                         | ✅ withdraw (~24k constraints) and commitment circuits; 15 soundness tests; **dev keys only**                              |
| `packages/chain-config`             | ✅ 26 networks / 52 chain ids, on-chain compatibility + verifier probes                                                    |
| `packages/crypto`                   | ✅ Poseidon, Merkle, notes, circuit inputs; cross-checked vs circomlibjs and Solidity                                      |
| `packages/sdk`                      | ✅ typed read-only SDK, error decoding, anvil integration tests                                                            |
| `services/{indexer,api,monitoring}` | ✅ finalized-only indexer (Postgres), rate-limited read API, alerting                                                      |
| `apps/web`                          | ✅ landing, dashboard, wallet connection, network switching, 7 app pages, docs ([design](docs/DESIGN_SYSTEM.md))           |
| Testnet deployment                  | ✅ Sepolia: 12 contracts, roles verified on-chain ([report](docs/reports/PHASE-8-SEPOLIA.md)); ⏳ proving flows and drills |
| Mainnet                             | ⛔ gated — see [docs/MAINNET_READINESS.md](docs/MAINNET_READINESS.md)                                                      |

## Quick start

Requirements: Node ≥ 22.12, pnpm 11, Foundry 1.10.1, circom 2.2.3 (for circuits).

```bash
pnpm install
pnpm build                    # all TypeScript packages, services and the web app
forge test                    # contracts: unit, fuzz, invariant
pnpm build:circuits           # compile circuits (circom)
pnpm test:circuits            # circuit soundness tests (uses committed dev keys)
pnpm test:zk                  # end-to-end Solidity tests with real proofs (FFI)
pnpm test && pnpm test:integration   # unit + anvil integration tests
pnpm dev:web                  # http://localhost:3000
pnpm probe:chains testnet     # read-only chain compatibility probe
pnpm probe:verifier testnet   # read-only Groth16 verifier probe via eth_call state override
```

## Deployments (testnets only)

| Testnet          | Chain id  | PrivacyPool (native ETH)                                                                                                                   | All 12 addresses                                                           |
| ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Unichain Sepolia | 1301      | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://sepolia.uniscan.xyz/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58)             | [`deployments/unichain/1301.json`](deployments/unichain/1301.json)         |
| Base Sepolia     | 84532     | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://sepolia.basescan.org/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58)            | [`deployments/base/84532.json`](deployments/base/84532.json)               |
| Arbitrum Sepolia | 421614    | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://sepolia.arbiscan.io/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58)             | [`deployments/arbitrum/421614.json`](deployments/arbitrum/421614.json)     |
| Ink Sepolia      | 763373    | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://explorer-sepolia.inkonchain.com/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58) | [`deployments/ink/763373.json`](deployments/ink/763373.json)               |
| Ethereum Sepolia | 11155111  | [`0x7f3B1d15f717F96258Bf065519AA62E5dd0B394d`](https://sepolia.etherscan.io/address/0x7f3B1d15f717F96258Bf065519AA62E5dd0B394d)            | [`deployments/ethereum/11155111.json`](deployments/ethereum/11155111.json) |
| OP Sepolia       | 11155420  | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://sepolia-optimism.etherscan.io/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58)   | [`deployments/optimism/11155420.json`](deployments/optimism/11155420.json) |
| Zora Sepolia     | 999999999 | [`0xc2108285b711CEEbe48bd387Cad08508243BdD58`](https://sepolia.explorer.zora.energy/address/0xc2108285b711CEEbe48bd387Cad08508243BdD58)    | [`deployments/zora/999999999.json`](deployments/zora/999999999.json)       |

Every manifest is generated from the Foundry broadcast by `scripts/testnet/make-manifest.mjs`, never typed by hand.
No contract is deployed on any mainnet; `Deploy.s.sol` refuses all 26 mainnet chain ids.

## Documentation

- Design: [Architecture](docs/ARCHITECTURE.md) · [Technical design](docs/TECHNICAL_DESIGN.md) · [Circuit spec](circuits/specifications/SPEC.md) · [Roles](docs/ROLES.md)
- Security: [Threat model](docs/THREAT_MODEL.md) · [Audit prep](docs/security/AUDIT_PREP.md) · [Dependency audit](docs/security/DEPENDENCY_AUDIT.md) · [SECURITY.md](SECURITY.md)
- Operations: [Chain compatibility](docs/CHAIN_COMPATIBILITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Incident response](docs/INCIDENT_RESPONSE.md) · [Mainnet readiness](docs/MAINNET_READINESS.md)
- Project: [Roadmap](docs/ROADMAP.md) · [Dependencies](docs/DEPENDENCIES.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Phase reports](docs/reports/)

## Repository

```
apps/web                Next.js app (landing, dashboard, docs)
contracts/              Solidity: access-control, core, registry, interfaces, verifier, test
circuits/               Circom sources, specification, tests/vectors, dev artifacts
packages/chain-config   Network registry, compatibility evidence, deployment manifests
packages/crypto         Client-side cryptography (Poseidon, Merkle, notes, inputs)
packages/sdk            @cipher-protocol/sdk
services/indexer|api|monitoring   Backend
scripts/                Deploy script, probes, test runners
deployments/            Generated deployment manifests (Sepolia; no mainnet)
```
