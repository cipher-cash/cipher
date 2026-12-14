import { VERIFIER_PROBES, findChain, getDeployment } from "@cipher-protocol/chain-config";
import { ArrowUpRight } from "lucide-react";
import { ChainIcon } from "@/components/ChainIcon";

const SEPOLIA = 11155111;
const short = (a?: string) => (a ? `${a.slice(0, 8)}…${a.slice(-6)}` : "—");

/**
 * Terminal-style deployment status. Every value comes from the generated deployment manifest or
 * recorded probe evidence; fee and caps are the parameters passed to Deploy.s.sol.
 */
export function StatusConsole() {
  const d = getDeployment(SEPOLIA);
  const contracts = Object.entries(d.contracts);
  const probes = VERIFIER_PROBES.mainnet;
  const verified = probes.reports.filter((r) => r.outcome === "verified").length;
  const gas = probes.reports
    .filter((r) => r.outcome === "verified" && r.estimatedGas)
    .map((r) => ({
      key: r.network,
      name: findChain(r.chainId)?.network.displayName ?? r.network,
      gas: Number(r.estimatedGas),
    }))
    .sort((a, b) => b.gas - a.gas);
  const max = Math.max(...gas.map((g) => g.gas), 1);
  const sepoliaGas = VERIFIER_PROBES.testnet.reports.find(
    (r) => r.chainId === SEPOLIA,
  )?.estimatedGas;

  const status: [string, string, "ok" | "warn"][] = [
    ["network", "sepolia (11155111)", "ok"],
    ["status", d.status, "ok"],
    ["contracts", String(contracts.length), "ok"],
    ["from_block", d.deployedAtBlock?.toLocaleString("en-US") ?? "—", "ok"],
    ["verify_gas", sepoliaGas ? Number(sepoliaGas).toLocaleString("en-US") : "—", "ok"],
    ["fee_bps", "10  (cap 50)", "ok"],
    ["max_deposit", "0.01 ETH", "ok"],
    ["proving_keys", "development — insecure", "warn"],
    ["audit", "none", "warn"],
    ["mainnet", "blocked", "warn"],
  ];

  return (
    <div className="glass overflow-hidden rounded-md">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5 font-mono text-[11px] tracking-wider text-subtle uppercase">
        <span className="flex items-center gap-2">
          <span className="led" aria-hidden="true" /> cipher@sepolia
        </span>
        <span>read-only</span>
      </div>
      <div className="grid lg:grid-cols-[1fr_1.1fr]">
        <div className="border-b border-border p-5 font-mono text-[13px] lg:border-r lg:border-b-0">
          <p className="text-subtle">
            <span className="text-accent">❯</span> cipher status --network sepolia
          </p>
          <dl className="mt-4 space-y-1.5">
            {status.map(([k, v, s]) => (
              <div key={k} className="flex items-baseline gap-2">
                <dt className="w-28 shrink-0 text-subtle">{k}</dt>
                <dd className="min-w-0 flex-1 truncate text-text">{v}</dd>
                <span className={s === "ok" ? "text-success" : "text-warning"}>
                  [{s === "ok" ? " OK " : "WARN"}]
                </span>
              </div>
            ))}
          </dl>
          <p className="caret mt-4 text-subtle">
            <span className="text-accent">❯</span>
          </p>
        </div>

        <div className="flex flex-col gap-6 p-5">
          <div>
            <p className="font-mono text-[11px] tracking-wider text-subtle uppercase">
              <span className="text-accent">{"// "}</span>verifier gas · mainnet probe ({verified}/
              {probes.reports.length} correct)
            </p>
            <ul className="mt-3 space-y-1.5 font-mono text-xs">
              {gas.map((g) => (
                <li key={g.name} className="grid grid-cols-[150px_1fr_56px] items-center gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-muted">
                    <ChainIcon network={g.key} name={g.name} className="size-4" />
                    <span className="truncate">{g.name}</span>
                  </span>
                  <span className="h-2 rounded-sm bg-border">
                    <span
                      className="block h-full rounded-sm bg-accent shadow-[0_0_10px_var(--glow)]"
                      style={{ width: `${(g.gas / max) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-text">{Math.round(g.gas / 1000)}k</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-wider text-subtle uppercase">
              <span className="text-accent">{"// "}</span>contracts
            </p>
            <ul className="mt-3 grid gap-x-6 gap-y-1 font-mono text-xs sm:grid-cols-2">
              {contracts.map(([name, addr]) => (
                <li key={name} className="flex items-center justify-between gap-2">
                  <span className="truncate text-muted">{name}</span>
                  <a
                    href={`https://sepolia.etherscan.io/address/${addr}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-text hover:text-accent"
                  >
                    {short(addr)}
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
