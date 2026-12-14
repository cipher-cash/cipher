"use client";

import { useAccount, useDisconnect, useSwitchChain } from "wagmi";
import { buttonClass } from "@/components/Button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, Empty, ErrorNote, Row } from "@/components/ui";
import { SUPPORTED_CHAINS, walletConnectEnabled } from "@/lib/wagmi";

export default function SettingsPage() {
  const { isConnected, connector, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending, error, variables } = useSwitchChain();

  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/settings
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Settings</h1>
      </div>
      <Card title="Appearance">
        <div className="flex items-center justify-between text-sm">
          <span>Theme (stored only in this browser)</span>
          <ThemeToggle />
        </div>
      </Card>
      <Card title="Wallet">
        {!isConnected ? (
          <Empty>No wallet connected.</Empty>
        ) : (
          <>
            <dl>
              <Row label="Connector">{connector?.name ?? "—"}</Row>
              <Row label="Chain">{chainId}</Row>
              <Row label="WalletConnect">
                {walletConnectEnabled ? "enabled" : "disabled (no project id configured)"}
              </Row>
            </dl>
            <button
              type="button"
              onClick={() => disconnect()}
              className={buttonClass("ghost", "mt-4 border border-border")}
            >
              Disconnect
            </button>
          </>
        )}
      </Card>
      <Card title="Switch network">
        {error && (
          <ErrorNote>
            Could not switch to chain {variables?.chainId}: {error.message.split("\n")[0]}
          </ErrorNote>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {SUPPORTED_CHAINS.filter((c) => c.testnet).map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={!isConnected || isPending || c.id === chainId}
              onClick={() => switchChain({ chainId: c.id })}
              className={buttonClass(
                c.id === chainId ? "primary" : "ghost",
                "h-9 border border-border disabled:opacity-50",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-subtle">
          Mainnets are hidden while CIPHER is testnet-only.
        </p>
      </Card>
      <Card title="Privacy">
        <p className="text-sm text-muted">
          This app sends RPC requests to public endpoints, which can see your IP address and the
          addresses you query. For better privacy, configure your own RPC in your wallet. The app
          stores nothing about you on any server.
        </p>
      </Card>
    </div>
  );
}
