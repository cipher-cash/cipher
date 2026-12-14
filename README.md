# CIPHER Protocol

**Universal EVM Privacy Infrastructure** — pre-audit, testnet-first, **not deployed anywhere**.

> ⚠️ Nothing in this repository has been independently audited. Verifier keys come from an **insecure
> development setup**. No contracts are deployed on any public network. Do not use with real funds.

CIPHER is a non-custodial, bounded privacy pool for EVM networks. Withdrawals prove in zero knowledge that a
note exists in the pool **and** that its deposit belongs to an approved association set; deposits are screened
and capped; depositors can always exit publicly (ragequit); no role can move user funds.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [circuits/specifications/SPEC.md](circuits/specifications/SPEC.md).

## Status

| Component                           | State                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `contracts/`                        | ✅ 10 contracts + generated Groth16 verifiers; 58 unit/fuzz/invariant + 11 ZK end-to-end tests        |
| `circuits/`                         | ✅ withdraw (~24k constraints) and commitment circuits; 15 soundness tests; **dev keys only**         |
| `packages/chain-config`             | ✅ 12 networks / 24 chain ids, on-chain compatibility + verifier probes                               |
| `packages/crypto`                   | ✅ Poseidon, Merkle, notes, circuit inputs; cross-checked vs circomlibjs and Solidity                 |
| `packages/sdk`                      | ✅ typed read-only SDK, error decoding, anvil integration tests                                       |
| `services/{indexer,api,monitoring}` | ✅ finalized-only indexer (Postgres), rate-limited read API, alerting                                 |
| `apps/web`                          | ✅ landing, dashboard, wallet connection, network switching, 7 app pages, docs                        |
| Testnet deployment                  | ⏳ tooling ready; needs a funded deployer and role holders ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) |
| Mainnet                             | ⛔ gated — see [docs/MAINNET_READINESS.md](docs/MAINNET_READINESS.md)                                 |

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
deployments/            Generated deployment manifests (none on public networks)
```
