# Dependency Audit — 2026-12-13

Command: `pnpm audit --audit-level low`. Before remediation: 12 advisories (5 high, 6 moderate, 1 low), all
transitive.

## Remediated with `overrides` (pnpm-workspace.yaml)

| Package              | From          | To     | Via                              | Verified by                |
| -------------------- | ------------- | ------ | -------------------------------- | -------------------------- |
| ws                   | 8.18.0        | 8.23.1 | WalletConnect (wagmi connectors) | web build + tests          |
| underscore           | 1.13.6        | 1.13.8 | snarkjs → bfj → jsonpath         | 15 circuit tests (proving) |
| uuid                 | 8.3.2 / 9.0.1 | 11.1.1 | MetaMask SDK utils               | web build + tests          |
| decode-uri-component | 0.2.2         | 0.5.1  | WalletConnect query-string       | web build + tests          |
| css-what             | 6.2.2         | 8.1.0  | RainbowKit → vanilla-extract     | web build + tests          |

WalletConnect runtime flows could not be exercised end-to-end without a WalletConnect project id; re-test
when one is configured (Phase 8).

## Accepted (documented) risks

| Package                              | Severity                                    | Where                                                    | Why accepted                                                                                                                                                                                           | Revisit                                        |
| ------------------------------------ | ------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| zod 3.22.4 (GHSA-mrhx-c7xc-m3w5)     | high (memory exhaustion on oversized input) | `@reown/appkit-common` (WalletConnect)                   | Only patched in zod 4.6.6+, a breaking major for this consumer. Impact is a client-side DoS of the user's own tab. WalletConnect is **disabled** unless `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is set. | When @reown ships a zod-4-compatible release   |
| elliptic 6.6.1 (GHSA-848j-6mx2-7j84) | low                                         | circomlibjs → ethers v5 (dev-only test-vector generator) | No patched release exists; not shipped to users or services                                                                                                                                            | When a patch exists or circomlibjs is replaced |

## Supply-chain controls

- Exact version pins and a lockfile; pnpm `minimumReleaseAge` policy (packages younger than the window are
  refused unless explicitly excluded — currently only `lucide-react@1.91.0`).
- Native install scripts disabled: `blake-hash`, `bufferutil`, `keccak`, `utf-8-validate` (pure-JS fallbacks).
- Releases younger than ~2 weeks avoided for new dependencies (snarkjs 0.7.6 chosen over 0.8.0, fastify
  5.12.8, pglite 0.6.1, react-query 5.107.2).
- Foundry and circom binaries verified against published SHA-256 digests.
