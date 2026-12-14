/**
 * Usage: pnpm --filter @cipher-protocol/chain-config probe [testnet|mainnet|<chainId>...]
 * Read-only: issues eth_chainId and eth_call requests only. Honors CIPHER_RPC_<chainId> overrides.
 */
import { NETWORKS } from "../networks.js";
import { resolveRpcUrl } from "../registry.js";
import { createProbeClient, probeChain, type ChainProbeReport } from "../probe.js";

const args = process.argv.slice(2);
const environment = args.includes("mainnet") ? "mainnet" : "testnet";
const explicitIds = args.filter((a) => /^\d+$/.test(a)).map(Number);

const targets = NETWORKS.map((n) => ({ network: n, endpoint: n[environment] })).filter(
  ({ endpoint }) => explicitIds.length === 0 || explicitIds.includes(endpoint.chainId),
);

const reports: (ChainProbeReport & { network: string })[] = await Promise.all(
  targets.map(async ({ network, endpoint }) => {
    const client = createProbeClient(resolveRpcUrl(endpoint.chainId, process.env));
    return { network: network.key, ...(await probeChain(client, endpoint.chainId)) };
  }),
);

const probedAt = new Date().toISOString();
console.log(JSON.stringify({ probedAt, environment, reports }, null, 2));
