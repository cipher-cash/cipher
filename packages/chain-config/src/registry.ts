import type { ChainEndpoint, Environment, NetworkConfig, NetworkKey } from "./types.js";
import { NETWORKS } from "./networks.js";

export class UnsupportedChainError extends Error {
  override readonly name = "UnsupportedChainError";
  constructor(readonly chainId: number) {
    super(`Chain ${chainId} is not supported by CIPHER Protocol`);
  }
}

export interface ResolvedChain {
  network: NetworkConfig;
  endpoint: ChainEndpoint;
}

const byKey = new Map<NetworkKey, NetworkConfig>(NETWORKS.map((n) => [n.key, n]));
const byChainId = new Map<number, ResolvedChain>();
for (const network of NETWORKS) {
  for (const endpoint of [network.mainnet, network.testnet]) {
    if (byChainId.has(endpoint.chainId)) {
      throw new Error(`Duplicate chain id ${endpoint.chainId} in network registry`);
    }
    byChainId.set(endpoint.chainId, { network, endpoint });
  }
}

export function listNetworks(): readonly NetworkConfig[] {
  return NETWORKS;
}

export function getNetwork(key: NetworkKey): NetworkConfig {
  const network = byKey.get(key);
  if (!network) throw new Error(`Unknown network key: ${key}`);
  return network;
}

export function findChain(chainId: number): ResolvedChain | undefined {
  return byChainId.get(chainId);
}

export function getChain(chainId: number): ResolvedChain {
  const resolved = byChainId.get(chainId);
  if (!resolved) throw new UnsupportedChainError(chainId);
  return resolved;
}

export function isSupportedChainId(chainId: number): boolean {
  return byChainId.has(chainId);
}

export function listChainIds(environment?: Environment): number[] {
  return NETWORKS.flatMap((n) => [n.mainnet, n.testnet])
    .filter((e) => environment === undefined || e.environment === environment)
    .map((e) => e.chainId);
}

/**
 * Environment variable that overrides the RPC URL for a chain, e.g. `CIPHER_RPC_8453`.
 * Keyed by chain id so mainnet and testnet can never be confused.
 */
export function rpcEnvVar(chainId: number): string {
  return `CIPHER_RPC_${chainId}`;
}

/**
 * Resolve the RPC URL for a chain. Pass the environment explicitly (e.g. `process.env`) so the
 * library stays free of runtime globals and works in browsers, Node and workers alike.
 */
export function resolveRpcUrl(
  chainId: number,
  env: Readonly<Record<string, string | undefined>> = {},
): string {
  const { endpoint } = getChain(chainId);
  const override = env[rpcEnvVar(chainId)]?.trim();
  if (!override) return endpoint.defaultRpcUrl;
  let url: URL;
  try {
    url = new URL(override);
  } catch {
    throw new Error(`${rpcEnvVar(chainId)} is not a valid URL`);
  }
  if (url.protocol !== "https:" && url.protocol !== "wss:" && !isLocalhost(url)) {
    throw new Error(
      `${rpcEnvVar(chainId)} must use https:// or wss:// (plain http only for localhost)`,
    );
  }
  return override;
}

function isLocalhost(url: URL): boolean {
  return url.hostname === "localhost" || url.hostname === "127.0.0.1";
}

export function explorerTxUrl(chainId: number, txHash: string): string | undefined {
  const { endpoint } = getChain(chainId);
  return endpoint.explorerUrl ? `${endpoint.explorerUrl}/tx/${txHash}` : undefined;
}

export function explorerAddressUrl(chainId: number, address: string): string | undefined {
  const { endpoint } = getChain(chainId);
  return endpoint.explorerUrl ? `${endpoint.explorerUrl}/address/${address}` : undefined;
}
