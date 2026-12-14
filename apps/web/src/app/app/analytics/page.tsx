"use client";

import { getDeployment } from "@cipher-protocol/chain-config";
import { useQuery } from "@tanstack/react-query";
import { useAccount, useChainId } from "wagmi";
import { Card, Loading, StateView } from "@/components/ui";
import { API_URL, type Loadable } from "@/lib/protocol";

interface Stats {
  deposits: number;
  withdrawals: number;
  ragequits: number;
  lastIndexedBlock: string | null;
}

async function loadStats(chainId: number): Promise<Loadable<Stats>> {
  const pool = getDeployment(chainId).contracts["PrivacyPool.NATIVE"];
  if (!pool)
    return {
      state: "empty",
      reason: "No pool is deployed on this network, so there is nothing to measure.",
    };
  if (!API_URL)
    return { state: "empty", reason: "No indexer API is configured (NEXT_PUBLIC_API_URL)." };
  try {
    const res = await fetch(`${API_URL}/v1/pools/${chainId}/${pool}/stats`, { cache: "no-store" });
    return res.ok
      ? { state: "ready", data: (await res.json()) as Stats }
      : { state: "error", message: `API responded ${res.status}` };
  } catch {
    return { state: "error", message: "Indexer API is unreachable." };
  }
}

export default function AnalyticsPage() {
  const { chainId: walletChain } = useAccount();
  const fallback = useChainId();
  const chainId = walletChain ?? fallback;
  const q = useQuery({ queryKey: ["stats", chainId], queryFn: () => loadStats(chainId) });
  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/analytics
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Protocol analytics</h1>
        <p className="mt-1 text-muted">
          Counts of finalized events only. CIPHER does not publish TVL or USD estimates: values
          would require price oracles and could mislead while the protocol is pre-audit.
        </p>
      </div>
      <Card title={`Chain ${chainId}`}>
        {q.isLoading ? (
          <Loading />
        ) : (
          <StateView value={q.data}>
            {(s) => (
              <div className="grid gap-4 sm:grid-cols-4">
                {[
                  ["Deposits", s.deposits],
                  ["Withdrawals", s.withdrawals],
                  ["Ragequits", s.ragequits],
                  ["Last indexed block", s.lastIndexedBlock ?? "—"],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <p className="font-display text-4xl font-bold">{value}</p>
                    <p className="text-sm text-subtle">{label}</p>
                  </div>
                ))}
              </div>
            )}
          </StateView>
        )}
      </Card>
    </div>
  );
}
