# Phase 1 Report — Foundation

Date: 2026-12-13 · Result: **complete** (all local checks green; CI not yet run on GitHub).

## Delivered

- pnpm monorepo (`apps/*`, `packages/*`), exact-pinned deps, lockfile, Prettier, EditorConfig.
- Foundry configured (`foundry.toml`, solc 0.8.28, fuzz/invariant profiles, `paris` fallback profile);
  OpenZeppelin 5.6.1 and forge-std v1.18.0 resolved through pnpm; toolchain smoke test.
- `@cipher-protocol/chain-config`: 12 networks / 24 chain ids sourced from `viem/chains`,
  compatibility flags, finality and gas policy, RPC override validation, deployment-manifest
  validator, read-only on-chain probe CLI, recorded probe evidence.
- `@cipher-protocol/web`: Next.js 16 + Tailwind 4, design tokens adapted from the requested
  reference design, dark/light theme, landing page with a compatibility matrix driven by real
  probe data, security headers.
- CI workflow (TypeScript, Foundry, dependency audit), `docker-compose.yml` for Phase 4.
- Docs: architecture, technical design, threat model, chain compatibility, dependencies,
  roadmap, design system, README, SECURITY, CONTRIBUTING.

## Commands and results

| Command                                    | Result                                               |
| ------------------------------------------ | ---------------------------------------------------- |
| `pnpm typecheck`                           | ✅                                                   |
| `pnpm lint`                                | ✅ 0 problems                                        |
| `pnpm test`                                | ✅ 33 tests (chain-config 27, web 6)                 |
| `forge fmt --check` / `forge test`         | ✅ 2 tests                                           |
| `pnpm --filter @cipher-protocol/web build` | ✅ static build                                      |
| `pnpm format:check`                        | ✅                                                   |
| `pnpm audit --audit-level high`            | ✅ no known vulnerabilities                          |
| `chain-config probe testnet` / `mainnet`   | 12/12 mainnets pass; 10/12 testnets pass (see below) |

## Issues found

1. ZKsync Sepolia default RPC returns chain id 312 instead of 300.
2. Scroll Sepolia public RPC returned HTTP 526.
3. jsdom 31 needs Node ≥ 22.22.2 → pinned jsdom 27.4.0.
4. RainbowKit 2.2.x is incompatible with wagmi 3 → Phase 5 will pin wagmi 2.19.x.

## Known limitations

- Docker and circom are not installed locally; `docker-compose.yml` is untested.
- The landing page was verified by build, unit tests and HTTP checks, not by a visual browser review.
- GitHub Actions has not run (no remote configured).
- No protocol contracts, circuits, backend or SDK yet — by design for Phase 1.

## Next task

Phase 2, step 1: `contracts/interfaces/IProtocolEvents.sol` and `AccessControlManager`
(OZ `AccessControlDefaultAdminRules` + timelock roles), with unit and fuzz tests, followed by
`ProtocolRegistry` and `AssetRegistry`, and `docs/ROLES.md`.
