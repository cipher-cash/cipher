# Architecture Overview

> Status (2026-12-13): all modules below are implemented and tested locally. Nothing is audited and nothing is
> deployed on a public network. See README for per-module status.

## 1. Goals and non-goals

**Goals**

- Confidential transfers of value on EVM networks using zero-knowledge membership proofs.
- Accountability built into the protocol: bounded pool sizes, association-set proofs, a public
  exit path, transparent and limited admin powers.
- One codebase, independent deployments on 12 EVM networks, each validated separately.
- Non-custodial: no component holds user keys, notes or funds on users' behalf.

**Non-goals (explicitly out of scope)**

- An unrestricted mixer. Every withdrawal must prove membership in an approved association set.
- Anonymous third-party payout relayers (v1 has none; any later relayer design needs its own review).
- Any mechanism whose purpose is to defeat lawful tracing or sanctions screening.
- Arbitrary asset confiscation or admin-directed transfers.
- Cross-chain bridging of private state. Pools are per chain.

## 2. Module map

```
                 ┌─────────────────────────── Users (browser wallet) ───────────────────────────┐
                 │                                                                               │
   ┌─────────────▼─────────────┐   reads    ┌──────────────────────┐   typed calls   ┌──────────▼──────────┐
   │ A. apps/web (Next.js)     │──────────▶│ E. packages/sdk      │───────────────▶│ B. Contracts (per    │
   │ dashboard, wallet, proofs │            │ queries, tx, errors  │                 │    chain deployment) │
   └─────────────┬─────────────┘            └──────────┬───────────┘                 └──────────▲──────────┘
                 │ client-side proving                 │ network data                           │ events
   ┌─────────────▼─────────────┐            ┌──────────▼───────────┐                 ┌──────────┴──────────┐
   │ C. packages/crypto +      │            │ packages/chain-config│                 │ F. services/indexer │
   │    circuits (Circom)      │            │ registry, flags,     │◀────────────────│    + monitoring     │
   └───────────────────────────┘            │ manifests, probes    │                 └──────────┬──────────┘
                                            └──────────────────────┘                            │
                                                                                     ┌──────────▼──────────┐
                                                                                     │ D. services/api     │
                                                                                     │ public read API     │
                                                                                     └─────────────────────┘
                     G. Security & compliance: policy contracts + ASP process + audit trail (cross-cutting)
```

| Module                   | Location                                  | Responsibility                                          | Interface                            |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------- | ------------------------------------ |
| A. Frontend              | `apps/web`                                | UI, wallet connection, client-side proof generation     | SDK, chain-config                    |
| B. Contracts             | `contracts/`                              | Registries, pool core, verifier adapters, policy, pause | ABI + events (`IProtocolEvents`)     |
| C. Cryptography          | `circuits/`, `packages/crypto`            | Circuits, Poseidon/Merkle helpers, witness gen          | Circuit spec (public inputs), TS API |
| D. Backend API           | `services/api`                            | Read-only public API over indexed data                  | REST/JSON, rate-limited              |
| E. SDK                   | `packages/sdk`                            | Typed contract interaction, queries, errors             | `@cipher-protocol/sdk`               |
| F. Indexer / monitoring  | `services/indexer`, `services/monitoring` | Event ingestion, health, alerts                         | Postgres schema, alert hooks         |
| G. Security / compliance | `contracts/*Policy*`, docs                | Screening, caps, association sets, incident response    | Policy contract + runbooks           |
| Chain config             | `packages/chain-config`                   | Network registry, compatibility, manifests              | TS API (implemented)                 |

## 3. Key design decisions

1. **Per-chain independence.** Each chain has its own pool, Merkle tree, nullifier set and
   verifier. No shared state, no cross-chain messaging. A failure on one chain cannot drain another.
2. **Shared cryptographic spec.** BN254 Groth16 + Poseidon is used everywhere the probe shows the
   precompiles (all 12 mainnets as of 2026-12-12). Circuits bind `chainId` and the pool address
   as public inputs so a proof can never be replayed on another chain or pool.
3. **Proving happens on the client.** Secrets never leave the user's device. The backend sees only
   public chain data.
4. **Bounded privacy (Privacy-Pools-style).** Withdrawals prove membership in (a) the pool's
   commitment tree and (b) an association set root published by an Association Set Provider
   (ASP). Deposits not in an approved set can still exit publicly to the original depositor
   ("ragequit"), so funds are never trapped and never confiscated.
5. **Minimal upgradeability.** Core contracts are immutable. Configuration (caps, fees within hard
   bounds, asset list, verifier registry entries) is adjustable through timelocked roles. A new
   circuit version means a new verifier and a new pool, not an in-place upgrade.
6. **Chain identity from viem.** Chain ids, RPCs, explorers and currencies come from
   `viem/chains`; CIPHER adds only policy and compatibility data.

## 4. Data classification

| Data                                 | Where it may live                      | Never                          |
| ------------------------------------ | -------------------------------------- | ------------------------------ |
| Note secret / nullifier preimage     | User device (encrypted export by user) | Backend, logs, analytics, URLs |
| Private keys / seed phrases          | User wallet                            | Anywhere in CIPHER             |
| Commitments, nullifier hashes, roots | Chain, indexer DB                      | —                              |
| Wallet addresses                     | Chain, indexer DB (public data)        | Joined with IP/device data     |
| IP addresses                         | Rate limiter memory (short TTL)        | Persistent storage, logs       |
| Admin actions                        | Chain events + append-only audit log   | —                              |

## 5. Repository layout (current and planned)

```
apps/web                 ✅ landing, dashboard, wallet connection, docs page (docs site = /docs route)
contracts/               ✅ access-control, core, registry, interfaces, verifier (+ tests, zk tests)
circuits/                ✅ src, specifications, tests (vectors), artifacts/dev (insecure dev keys)
packages/chain-config    ✅ network registry, probes, evidence, deployment manifests
packages/crypto          ✅ Poseidon, Merkle, notes, circuit inputs (shared-types folded in here and in sdk)
packages/sdk             ✅ @cipher-protocol/sdk
services/indexer|api|monitoring  ✅ backend
scripts/                 ✅ Deploy.s.sol, probes, runners
deployments/<network>/<chainId>.json   ⏳ generated on first public deployment
```

Directories are created when they receive real content, never as empty placeholders.
