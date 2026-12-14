import { NETWORKS, getDeployment } from "@cipher-protocol/chain-config";
import { ChainIcon } from "@/components/ChainIcon";
import { NetworkMatrix } from "@/components/NetworkMatrix";
import { Pill } from "@/components/Pill";
import { Card } from "@/components/ui";

export default function NetworksPage() {
  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/networks
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Network explorer</h1>
        <p className="mt-1 text-muted">
          Compatibility evidence and deployment status for all {NETWORKS.length} target networks.
        </p>
      </div>
      <NetworkMatrix />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...NETWORKS]
          .sort((a, b) => a.rolloutPriority - b.rolloutPriority)
          .map((n) => (
            <Card
              key={n.key}
              title={n.displayName}
              icon={<ChainIcon network={n.key} name={n.displayName} />}
              action={<Pill>{getDeployment(n.testnet.chainId).status}</Pill>}
            >
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-subtle">Testnet</dt>
                  <dd className="font-mono">
                    {n.testnet.name} · {n.testnet.chainId}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Mainnet</dt>
                  <dd className="font-mono">{n.mainnet.chainId}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Native currency</dt>
                  <dd>{n.mainnet.nativeCurrency.symbol}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Fee model</dt>
                  <dd>{n.gas.feeModel}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">Finality</dt>
                  <dd>
                    {n.finality.indexerBlockTag} (fallback {n.finality.fallbackConfirmations})
                  </dd>
                </div>
              </dl>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">
                {n.features.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </Card>
          ))}
      </div>
    </div>
  );
}
