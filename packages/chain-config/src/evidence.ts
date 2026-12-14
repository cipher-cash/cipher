import mainnet from "./evidence/chain-probe-2026-12-12-mainnet.json" with { type: "json" };
import testnet from "./evidence/chain-probe-2026-12-12-testnet.json" with { type: "json" };
import verifierMainnet from "./evidence/verifier-probe-2026-12-13-mainnet.json" with { type: "json" };
import verifierTestnet from "./evidence/verifier-probe-2026-12-13-testnet.json" with { type: "json" };
import type { ChainProbeReport, ProbeOutcome } from "./probe.js";
import type { Environment, NetworkKey } from "./types.js";

/**
 * Recorded output of `pnpm --filter @cipher-protocol/chain-config probe <env>`.
 * These are point-in-time observations of public RPC nodes, not deployment results.
 * Re-run the probe and replace the files to refresh them.
 */
export interface ProbeSnapshot {
  probedAt: string;
  environment: Environment;
  reports: (ChainProbeReport & { network: NetworkKey })[];
}

export const PROBE_SNAPSHOTS: Record<Environment, ProbeSnapshot> = {
  mainnet: mainnet as ProbeSnapshot,
  testnet: testnet as ProbeSnapshot,
};

export type ProbeSummary = "all-supported" | "partial" | "unreachable";

export function summarizeProbe(report: ChainProbeReport): ProbeSummary {
  const outcomes: ProbeOutcome[] = report.results.map((r) => r.outcome);
  if (outcomes.length === 0 || report.results.some((r) => r.probe === "eth_chainId"))
    return "unreachable";
  return outcomes.every((o) => o === "supported") ? "all-supported" : "partial";
}

/** Recorded output of `node scripts/verifier-probe.mjs <env>` (Groth16 verifier via eth_call, dev keys). */
export interface VerifierProbeSnapshot {
  probedAt: string;
  environment: Environment;
  circuit: string;
  reports: {
    network: NetworkKey;
    chainId: number;
    outcome: "verified" | "wrong-result" | "error";
    validProof?: boolean;
    tamperedProof?: boolean;
    estimatedGas?: string;
    detail?: string;
  }[];
}

export const VERIFIER_PROBES: Record<Environment, VerifierProbeSnapshot> = {
  mainnet: verifierMainnet as VerifierProbeSnapshot,
  testnet: verifierTestnet as VerifierProbeSnapshot,
};
