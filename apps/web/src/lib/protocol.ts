import { CipherClient, CipherError, type ProtocolStatus } from "@cipher-protocol/sdk";
import { findChain, getDeployment } from "@cipher-protocol/chain-config";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export type Loadable<T> =
  | { state: "loading" }
  | { state: "empty"; reason: string }
  | { state: "error"; message: string }
  | { state: "ready"; data: T };

/** Protocol status for a chain, or an explicit "not deployed" empty state. Never fabricates data. */
export async function loadProtocolStatus(chainId: number): Promise<Loadable<ProtocolStatus>> {
  if (!findChain(chainId))
    return { state: "empty", reason: "This network is not supported by CIPHER." };
  const deployment = getDeployment(chainId);
  if (deployment.status === "not-deployed") {
    return { state: "empty", reason: "CIPHER contracts are not deployed on this network yet." };
  }
  try {
    const status = await new CipherClient({ chainId }).getProtocolStatus();
    return { state: "ready", data: status };
  } catch (err) {
    return {
      state: "error",
      message: err instanceof CipherError ? err.message : "Could not read protocol status.",
    };
  }
}

export interface ApiEvent {
  blockNumber: string;
  logIndex: number;
  txHash: string;
  event: "Deposited" | "Withdrawn" | "Ragequit";
  account: string;
  value: string;
  fee: string;
}

export async function loadPoolEvents(
  chainId: number,
  account?: string,
): Promise<Loadable<ApiEvent[]>> {
  if (!API_URL) {
    return {
      state: "empty",
      reason: "No indexer API is configured for this deployment (NEXT_PUBLIC_API_URL).",
    };
  }
  const pool = getDeployment(chainId).contracts["PrivacyPool.NATIVE"];
  if (!pool)
    return {
      state: "empty",
      reason: "No pool is deployed on this network, so there is no activity.",
    };
  try {
    const res = await fetch(`${API_URL}/v1/pools/${chainId}/${pool}/events?limit=100`, {
      cache: "no-store",
    });
    if (!res.ok) return { state: "error", message: `Indexer API responded ${res.status}.` };
    const body = (await res.json()) as { events: ApiEvent[] };
    const events = account
      ? body.events.filter((e) => e.account.toLowerCase() === account.toLowerCase())
      : body.events;
    return events.length
      ? { state: "ready", data: events }
      : { state: "empty", reason: "No finalized activity yet." };
  } catch {
    return { state: "error", message: "Indexer API is unreachable." };
  }
}
