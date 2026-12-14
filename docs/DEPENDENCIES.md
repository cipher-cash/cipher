# Dependency and Tooling Plan

All JavaScript dependencies are pinned exactly (`.npmrc: save-exact=true`) and locked in
`pnpm-lock.yaml`. Versions were checked against the npm registry on 2026-12-13.

## Installed (Phase 1)

| Tool / package             | Version                    | Where             | Why this version                                                           |
| -------------------------- | -------------------------- | ----------------- | -------------------------------------------------------------------------- |
| Node.js                    | 22.14.0 (`.nvmrc`)         | all               | LTS; Next 16 requires ≥ 22.12                                              |
| pnpm                       | 11.13.1                    | all               | Workspaces, strict lockfile, supply-chain policy check                     |
| TypeScript                 | 5.9.3                      | all               | TS 7.0 is current, but `eslint-config-next@16.5.1` peers `typescript <6.1` |
| Foundry (forge/cast/anvil) | 1.10.1                     | contracts         | Latest stable; Windows binary checksum-verified                            |
| solc                       | 0.8.28                     | contracts         | Mature 0.8.x with Cancun support; bumped only with review                  |
| @openzeppelin/contracts    | 5.6.1                      | contracts         | Installed via pnpm so the version is locked                                |
| forge-std                  | v1.18.0 (git tag via pnpm) | contracts         | The `forge-std` npm package is an unrelated third-party publish — avoided  |
| viem                       | 2.58.13                    | chain-config, web | Chain definitions for all 12 networks incl. Robinhood Chain                |
| Next.js                    | 16.5.1                     | web               | App Router, Turbopack builds                                               |
| React / React DOM          | 19.3.1                     | web               | Required by Next 16                                                        |
| Tailwind CSS               | 4.3.5                      | web               | CSS-first tokens (`@theme`)                                                |
| lucide-react               | 1.91.0                     | web               | Icon set matching the reference design                                     |
| ESLint                     | 9.39.5                     | web               | `eslint-config-next` flat config; ESLint 10 not yet peered                 |
| Vitest                     | 5.1.2                      | tests             |                                                                            |
| jsdom                      | 27.4.0                     | web tests         | jsdom 31 requires Node ≥ 22.22.2 — would break on the pinned Node          |
| Prettier                   | 3.10.2                     | root              |                                                                            |

## Planned

| Phase  | Package                                                                   | Note                                                     |
| ------ | ------------------------------------------------------------------------- | -------------------------------------------------------- |
| 3      | circom 2.2.x, snarkjs, circomlib, circomlibjs, circomspect                | circom is a Rust binary — not installed yet              |
| 5      | wagmi **2.19.x**, @rainbow-me/rainbowkit 2.2.x, @tanstack/react-query 5.x | RainbowKit peers `wagmi ^2.9`; wagmi 3.x is incompatible |
| 5      | shadcn/ui (copied components), Radix primitives                           |                                                          |
| 4      | pg / drizzle or kysely, ioredis, pino, fastify                            | Decided in Phase 4 design                                |
| 7      | slither, aderyn, semgrep                                                  | Static analysis in CI                                    |
| ZKsync | foundry-zksync / zksolc                                                   | Separate pipeline, Phase 8                               |

## Added in Phases 2–7 (exact pins)

| Package / tool                 | Version         | Where                  | Note                                                                  |
| ------------------------------ | --------------- | ---------------------- | --------------------------------------------------------------------- |
| circom                         | 2.2.3           | circuits               | Official binary, SHA-256 verified (local + CI)                        |
| snarkjs                        | 0.7.6           | circuits, crypto tests | 0.8.0 was 3 days old at selection time — skipped                      |
| circomlib                      | 2.0.5           | circuits               | Poseidon, bitify, comparators, mux                                    |
| circomlibjs                    | 0.1.7           | crypto (dev)           | Reference vectors only; pulls ethers v5 (elliptic advisory, dev-only) |
| poseidon-lite                  | 0.3.0           | crypto                 | Client Poseidon, cross-checked against circomlibjs                    |
| poseidon-solidity              | 0.0.5           | contracts              | PoseidonT2/T3/T4 libraries, cross-checked against vectors             |
| fastify / @fastify/rate-limit  | 5.12.8 / 11.3.0 | api                    |                                                                       |
| pg / @types/pg                 | 8.23.1          | indexer, api           |                                                                       |
| @electric-sql/pglite           | 0.6.1           | tests                  | Real Postgres engine (WASM) for store tests                           |
| zod                            | 4.6.7           | services               | Env and input validation                                              |
| wagmi / @rainbow-me/rainbowkit | 2.19.5 / 2.2.11 | web                    | RainbowKit requires wagmi 2.x                                         |
| @tanstack/react-query          | 5.107.2         | web                    |                                                                       |
| Slither                        | 0.11.3          | security review        | Run from an isolated virtualenv, not a project dependency             |

Deviation: shadcn/ui was not adopted. The app uses a small set of in-house components that implement the
requested copyhaste-style design directly; shadcn can be introduced later without changing tokens.
Security overrides for transitive dependencies: see `docs/security/DEPENDENCY_AUDIT.md`.

## Not available on this machine (2026-12-13)

- `docker` — `docker-compose.yml` is written but untested locally.
- `circom` — installed later to `~/.circom/bin` (v2.2.3).
