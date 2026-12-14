"use client";

import { getDeployment } from "@cipher-protocol/chain-config";
import { CipherClient, type AssetInfo } from "@cipher-protocol/sdk";
import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";
import { useAccount, useChainId } from "wagmi";
import { Card, Loading, StateView } from "@/components/ui";
import type { Loadable } from "@/lib/protocol";

async function loadAssets(chainId: number): Promise<Loadable<AssetInfo[]>> {
  if (getDeployment(chainId).status === "not-deployed") {
    return {
      state: "empty",
      reason: "No asset registry is deployed on this network yet, so no assets are listed.",
    };
  }
  try {
    const assets = await new CipherClient({ chainId }).listAssets();
    return assets.length
      ? { state: "ready", data: assets }
      : { state: "empty", reason: "No assets are listed." };
  } catch {
    return { state: "error", message: "Could not read the asset registry from the RPC." };
  }
}

export default function AssetsPage() {
  const { chainId: walletChain } = useAccount();
  const fallback = useChainId();
  const chainId = walletChain ?? fallback;
  const q = useQuery({ queryKey: ["assets", chainId], queryFn: () => loadAssets(chainId) });
  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/assets
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Asset registry</h1>
        <p className="mt-1 text-muted">
          Assets listed on-chain with their per-deposit and per-pool caps. Caps are an
          abuse-prevention control.
        </p>
      </div>
      <Card title={`Chain ${chainId}`}>
        {q.isLoading ? (
          <Loading />
        ) : (
          <StateView value={q.data}>
            {(assets) => (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-subtle uppercase">
                    <th scope="col" className="py-2">
                      Asset
                    </th>
                    <th scope="col">Deposits</th>
                    <th scope="col">Max deposit</th>
                    <th scope="col">Pool cap</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => (
                    <tr key={a.asset} className="border-t border-border/70">
                      <td className="py-2 font-mono text-xs">{a.asset}</td>
                      <td>{a.depositsEnabled ? "enabled" : "disabled"}</td>
                      <td>{formatUnits(a.maxDeposit, a.decimals)}</td>
                      <td>{formatUnits(a.poolCap, a.decimals)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </StateView>
        )}
      </Card>
    </div>
  );
}
