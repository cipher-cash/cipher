"use client";

import { useQuery } from "@tanstack/react-query";
import { useAccount, useChainId } from "wagmi";
import { Card, Empty, Loading, StateView } from "@/components/ui";
import { loadPoolEvents } from "@/lib/protocol";
import { ActivityTable } from "./ActivityTable";

export default function ActivityPage() {
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const fallbackChain = useChainId();
  const chainId = walletChainId ?? fallbackChain;
  const [mine, all] = [
    useQuery({
      queryKey: ["events", chainId, address],
      queryFn: () => loadPoolEvents(chainId, address),
      enabled: isConnected,
    }),
    useQuery({ queryKey: ["events", chainId, "all"], queryFn: () => loadPoolEvents(chainId) }),
  ];
  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/activity
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Transaction history</h1>
        <p className="mt-1 text-muted">
          Finalized pool events from the indexer. Pending transactions appear once final.
        </p>
      </div>
      <Card title="Your transactions">
        {!isConnected ? (
          <Empty>Connect a wallet to filter activity by your address.</Empty>
        ) : mine.isLoading ? (
          <Loading />
        ) : (
          <StateView value={mine.data}>
            {(rows) => <ActivityTable rows={rows} chainId={chainId} />}
          </StateView>
        )}
      </Card>
      <Card title="All pool activity">
        {all.isLoading ? (
          <Loading />
        ) : (
          <StateView value={all.data}>
            {(rows) => <ActivityTable rows={rows} chainId={chainId} />}
          </StateView>
        )}
      </Card>
    </div>
  );
}
