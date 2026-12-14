# Contributing

1. Read `docs/ARCHITECTURE.md` and the threat model before changing contracts or circuits.
2. Pin exact versions (`save-exact`); justify new dependencies in `docs/DEPENDENCIES.md`.
3. Before opening a PR run: `pnpm typecheck && pnpm lint && pnpm test && forge fmt --check && forge test`.
4. Never commit secrets, private keys, `.env` files, `.zkey`/`.ptau` setup material or
   hand-written contract addresses.
5. Never display fabricated data (TVL, volumes, transactions) in the UI.
6. Contract changes need unit + fuzz tests; invariants for anything that holds funds.
7. Security-sensitive changes (contracts, circuits, crypto, auth) require two reviewers.
