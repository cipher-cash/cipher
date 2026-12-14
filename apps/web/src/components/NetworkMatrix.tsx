"use client";

import type { Environment } from "@cipher-protocol/chain-config";
import { Check, CircleAlert, Minus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { buildMatrixRows, probedAt, type MatrixRow } from "@/lib/networks";
import { Pill } from "./Pill";

const EXECUTION_LABEL: Record<MatrixRow["execution"], string> = {
  "evm-equivalent": "EVM-equivalent",
  "evm-compatible": "EVM-compatible",
  "custom-vm": "Custom VM",
};

function ProbeCell({ outcome, label }: { outcome: MatrixRow["probes"]["bn254"]; label: string }) {
  const map = {
    supported: { icon: Check, cls: "text-success", text: "passed" },
    unsupported: { icon: X, cls: "text-danger", text: "failed" },
    error: { icon: CircleAlert, cls: "text-warning", text: "not reachable" },
    missing: { icon: Minus, cls: "text-subtle", text: "not probed" },
  } as const;
  const { icon: Icon, cls, text } = map[outcome];
  return (
    <td className="px-3 py-3 text-center">
      <Icon className={cn("mx-auto size-4", cls)} aria-hidden="true" />
      <span className="sr-only">
        {label}: {text}
      </span>
    </td>
  );
}

export function NetworkMatrix() {
  const [env, setEnv] = useState<Environment>("testnet");
  const rows = useMemo(() => buildMatrixRows(env), [env]);
  const date = new Date(probedAt(env)).toISOString().slice(0, 10);

  return (
    <div className="glass overflow-hidden rounded-[28px] text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-border-strong" />
          <span className="size-3 rounded-full bg-border-strong" />
          <span className="size-3 rounded-full bg-border-strong" />
          <span className="ml-3 font-mono text-xs text-subtle">chain-config · compatibility</span>
        </div>
        <div role="tablist" aria-label="Environment" className="flex rounded-full bg-text/5 p-1">
          {(["testnet", "mainnet"] as const).map((e) => (
            <button
              key={e}
              role="tab"
              type="button"
              aria-selected={env === e}
              onClick={() => setEnv(e)}
              className={cn(
                "h-8 rounded-full px-4 text-sm font-semibold capitalize transition-colors",
                env === e ? "bg-text text-bg" : "text-text/60 hover:text-text",
              )}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">
            {env} compatibility probe results recorded on {date}
          </caption>
          <thead>
            <tr className="text-xs tracking-wide text-subtle uppercase">
              <th scope="col" className="px-5 py-3 text-left font-medium">
                Network
              </th>
              <th scope="col" className="px-3 py-3 text-left font-medium">
                Chain ID
              </th>
              <th scope="col" className="px-3 py-3 text-left font-medium">
                Execution
              </th>
              <th scope="col" className="px-3 py-3 text-center font-medium">
                BN254
              </th>
              <th scope="col" className="px-3 py-3 text-center font-medium">
                PUSH0
              </th>
              <th scope="col" className="px-3 py-3 text-center font-medium">
                TSTORE
              </th>
              <th scope="col" className="px-5 py-3 text-right font-medium">
                Deployment
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-border/70 hover:bg-text/[0.03]">
                <th scope="row" className="px-5 py-3 text-left font-semibold">
                  {r.name}
                  {r.probeSummary === "unreachable" && (
                    <span className="block text-xs font-normal text-warning" title={r.probeDetail}>
                      Probe failed: {r.probeDetail ?? "no data"}
                    </span>
                  )}
                </th>
                <td className="px-3 py-3 font-mono text-muted">{r.chainId}</td>
                <td className="px-3 py-3 text-muted">{EXECUTION_LABEL[r.execution]}</td>
                <ProbeCell outcome={r.probes.bn254} label="BN254 precompiles" />
                <ProbeCell outcome={r.probes.push0} label="PUSH0" />
                <ProbeCell outcome={r.probes.tstore} label="Transient storage" />
                <td className="px-5 py-3 text-right">
                  <Pill tone={r.deployment === "not-deployed" ? "neutral" : "success"}>
                    {r.deployment === "not-deployed"
                      ? "Not deployed"
                      : r.deployment.charAt(0).toUpperCase() +
                        r.deployment.slice(1).replace("-", " ")}
                  </Pill>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="border-t border-border px-5 py-3 text-xs text-subtle">
        Recorded {date} with read-only <span className="font-mono">eth_call</span> probes against
        public RPCs. Evidence of node behaviour — not a deployment or verifier guarantee.
      </p>
    </div>
  );
}
