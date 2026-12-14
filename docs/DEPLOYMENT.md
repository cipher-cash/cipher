# Deployment Runbook (Testnet)

> Mainnet deployment is blocked in code (`Deploy.s.sol` reverts on mainnet chain ids unless
> `ALLOW_MAINNET=true`) and by policy until every item in `MAINNET_READINESS.md` is complete.

## Prerequisites

1. `forge build` and `pnpm build` succeed; `forge test`, `FOUNDRY_PROFILE=zk forge test` and all package tests pass.
2. Chain passes both probes: `pnpm --filter @cipher-protocol/chain-config probe testnet` and
   `node scripts/verifier-probe.mjs testnet`.
3. Deployer key in an encrypted keystore (`cast wallet import cipher-deployer --interactive`) or a hardware
   wallet. **Never** put a private key in `.env`, shell history or CI.
4. Role holders prepared: a TimelockController (or Safe for testnet) as `FINAL_ADMIN`, a guardian multisig,
   an ASP multisig, and a fee recipient. For a testnet-only setup, `pwsh scripts/testnet/create-wallets.ps1`
   creates encrypted keystores (`cipher-deployer`, `cipher-admin`, `cipher-guardian`, `cipher-asp`) with
   passwords you type, and writes the public addresses to `.env.testnet`. Single EOAs are never acceptable
   role holders on mainnet.

## Deploy

```bash
export FINAL_ADMIN=0x...   GUARDIAN=0x...   ASP=0x...   FEE_RECIPIENT=0x...
export FEE_BPS=10 NATIVE_MAX_DEPOSIT=100000000000000000 NATIVE_POOL_CAP=1000000000000000000
export SOURCE_COMMIT=0x$(git rev-parse HEAD)            # 20-byte commit recorded in NetworkRegistry
export CIPHER_RPC_84532=https://<your-dedicated-rpc>

forge script scripts/foundry/Deploy.s.sol \
  --rpc-url $CIPHER_RPC_84532 --account cipher-deployer --broadcast --verify
```

Output: `deployments/output/<chainId>.json` (git-ignored scratch). Convert it into a reviewed manifest at
`deployments/<network-key>/<chainId>.json`, validate it with `parseDeploymentManifest`, register it in
`packages/chain-config/src/deployments.ts`, and open a PR — addresses are never typed by hand.

### Stalled transactions

Testnet base fees can spike far above forge's default fee cap (2x the base fee at send time), leaving a
transaction pending indefinitely. `scripts/testnet/deploy.ps1` therefore passes explicit caps
(`-MaxFeeWei`, `-PriorityFeeWei`). If a run still stalls: replace the pending nonce with `cast send` (same
target and calldata, higher fee), then redeploy from scratch. Do **not** patch forge's broadcast files and
`--resume`: forge 1.10 also keeps a recovery journal in `cache/`, and a patched broadcast log is ignored,
so forge re-sends the replaced nonce and fails with "nonce too low" (observed on Sepolia, 2026-12-14).
Contracts left behind by an abandoned run hold no funds and nothing references them; record them under
`deployments/abandoned/`.

## Post-deploy checklist

- [ ] `FINAL_ADMIN` calls `acceptDefaultAdminTransfer()` after the delay; deployer holds no roles (`hasRole` checks).
- [ ] Contracts verified on the explorer.
- [ ] `NetworkRegistry.DEPLOYED_CHAIN_ID` and `SOURCE_COMMIT` match the manifest.
- [ ] Indexer and monitoring running for the chain; monitoring shows no alerts.
- [ ] Incident drill: guardian pauses and unpauses deposits; monitoring alerts and resolves (see INCIDENT_RESPONSE.md).
- [ ] Deposit, partial withdraw, change-note withdraw and ragequit executed with test funds.

## ZKsync Era

Not covered by `Deploy.s.sol`. Requires foundry-zksync / zksolc, separate CREATE2 handling and its own test run.
The verifier probe shows the EVM-bytecode verifier executes correctly on ZKsync mainnet, but a native EraVM
deployment path has not been built or tested.

## What was actually executed (2026-12-13)

- Local anvil: full deploy + real deposit (`cast send`) — success; integration suites deploy fresh stacks per run.
- Public testnets: **not deployed** — requires a funded deployer and role holders, which only the project owner can provide.

## Web app hosting (ciphercash.finance)

The web app runs on a shared VPS next to unrelated sites; nothing else on that host is modified.

| Item        | Value                                                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL         | https://ciphercash.finance (`www` redirects to apex; HTTP redirects to HTTPS)                                                                                               |
| Process     | systemd `cipher-web.service`, user `cipher` (no login shell), `next start` on `127.0.0.1:3600`                                                                              |
| Code        | `/opt/cipher/src` — a clone of `github.com/cipher-cash/cipher` `main`                                                                                                       |
| TLS / proxy | Caddy site block between `# >>> cipher` and `# <<< cipher` in `/etc/caddy/Caddyfile` (backup taken before the edit); certificates are issued automatically by Let's Encrypt |
| Access      | SSH key `~/.ssh/cipher_vps` (installed with `scripts/vps/install-key.ps1`); no password logins are used by tooling                                                          |

Update to the latest pushed commit: `pwsh scripts/vps/update.ps1` (pull, install, build as `cipher`, restart, local health check).
