"use client";

import { findChain, getDeployment, isSupportedChainId } from "@cipher-protocol/chain-config";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { formatUnits } from "viem";
import { useAccount, useBalance, useChainId } from "wagmi";
import { Pill } from "@/components/Pill";
import { Card, Empty, ErrorNote, Loading, Row, StateView } from "@/components/ui";
import { buildMatrixRows } from "@/lib/networks";
import { loadPoolEvents, loadProtocolStatus } from "@/lib/protocol";
import { ActivityTable } from "./activity/ActivityTable";

export default function Dashboard() {
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const configChainId = useChainId();
  const chainId = walletChainId ?? configChainId;
  const supported = isSupportedChainId(chainId);
  const resolved = findChain(chainId);
  const deployment = getDeployment(chainId);
  const balance = useBalance({ address, chainId, query: { enabled: isConnected && supported } });

  const status = useQuery({
    queryKey: ["status", chainId],
    queryFn: () => loadProtocolStatus(chainId),
  });
  const events = useQuery({
    queryKey: ["events", chainId, address],
    queryFn: () => loadPoolEvents(chainId, address),
    enabled: isConnected,
  });
  const probe = resolved
    ? buildMatrixRows(resolved.endpoint.environment).find((r) => r.chainId === chainId)
    : undefined;

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-3">
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-muted">
          Live, read-only view of your wallet and the CIPHER deployment on the selected network.
        </p>
      </div>

      <Card title="Wallet">
        {!isConnected ? (
          <Empty>
            Connect a wallet to see your address and balance. CIPHER never asks for a seed phrase or
            private key.
          </Empty>
        ) : (
          <dl>
            <Row label="Address">
              <span className="font-mono text-xs">{address}</span>
            </Row>
            <Row label="Balance">
              {balance.isLoading ? (
                "…"
              ) : balance.isError ? (
                <span className="text-danger">RPC error</span>
              ) : balance.data ? (
                `${Number(formatUnits(balance.data.value, balance.data.decimals)).toLocaleString(undefined, { maximumFractionDigits: 6 })} ${balance.data.symbol}`
              ) : (
                "—"
              )}
            </Row>
          </dl>
        )}
      </Card>

      <Card title="Network">
        {!resolved ? (
          <ErrorNote>
            Chain {chainId} is not supported. Use the banner above to switch networks.
          </ErrorNote>
        ) : (
          <dl>
            <Row label="Network">{resolved.endpoint.name}</Row>
            <Row label="Chain ID">
              <span className="font-mono">{chainId}</span>
            </Row>
            <Row label="Environment">
              <Pill tone={resolved.endpoint.environment === "testnet" ? "info" : "warning"}>
                {resolved.endpoint.environment}
              </Pill>
            </Row>
            <Row label="Compatibility probe">
              {probe?.probeSummary === "all-supported" ? (
                <Pill tone="success">all probes passed</Pill>
              ) : (
                <Pill tone="warning">{probe?.probeSummary ?? "not probed"}</Pill>
              )}
            </Row>
          </dl>
        )}
      </Card>

      <Card title="Protocol status">
        {status.isLoading ? (
          <Loading />
        ) : (
          <StateView value={status.data}>
            {(s) => (
              <dl>
                <Row label="Deposits">
                  {s.depositsPaused ? (
                    <Pill tone="warning">paused</Pill>
                  ) : (
                    <Pill tone="success">open</Pill>
                  )}
                </Row>
                <Row label="Fee">{(s.feeBps / 100).toFixed(2)}%</Row>
                <Row label="Association roots">{s.associationRootCount.toString()}</Row>
              </dl>
            )}
          </StateView>
        )}
      </Card>

      <Card title="Contract addresses" className="xl:col-span-2">
        {Object.keys(deployment.contracts).length === 0 ? (
          <Empty>
            No contract addresses — CIPHER is <strong>not deployed</strong> on this network (status:{" "}
            {deployment.status}). Addresses appear here only from a verified deployment manifest.
          </Empty>
        ) : (
          <dl>
            {Object.entries(deployment.contracts).map(([name, addr]) => (
              <Row key={name} label={name}>
                <span className="font-mono text-xs">{addr}</span>
              </Row>
            ))}
          </dl>
        )}
      </Card>

      <Card title="Security notices">
        <ul className="space-y-3 text-sm">
          <li className="flex gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            Not audited. Do not use with real funds.
          </li>
          <li className="flex gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            Current verifier keys come from a development setup and are insecure.
          </li>
          <li className="flex gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            Never share note secrets. CIPHER support will never ask for them.
          </li>
        </ul>
        <Link
          href="/app/security"
          className="mt-4 inline-block text-sm font-semibold text-accent hover:underline"
        >
          Security center →
        </Link>
      </Card>

      <Card title="Your activity" className="xl:col-span-3">
        {!isConnected ? (
          <Empty>Connect a wallet to see your finalized activity.</Empty>
        ) : events.isLoading ? (
          <Loading />
        ) : (
          <StateView value={events.data}>
            {(rows) => <ActivityTable rows={rows} chainId={chainId} />}
          </StateView>
        )}
      </Card>
    </div>
  );
}
