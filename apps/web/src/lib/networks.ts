import {
  NETWORKS,
  PROBE_SNAPSHOTS,
  getDeployment,
  summarizeProbe,
  type DeploymentStatus,
  type Environment,
  type ExecutionEnvironment,
  type ProbeOutcome,
  type ProbeSummary,
} from "@cipher-protocol/chain-config";

export interface MatrixRow {
  key: string;
  name: string;
  chainId: number;
  chainName: string;
  execution: ExecutionEnvironment;
  probes: {
    bn254: ProbeOutcome | "missing";
    push0: ProbeOutcome | "missing";
    tstore: ProbeOutcome | "missing";
  };
  probeSummary: ProbeSummary;
  probeDetail: string | undefined;
  deployment: DeploymentStatus;
}

/** Combine static registry data, recorded probe evidence and deployment manifests. No live RPC calls. */
export function buildMatrixRows(environment: Environment): MatrixRow[] {
  const snapshot = PROBE_SNAPSHOTS[environment];
  return [...NETWORKS]
    .sort(
      (a, b) => a.rolloutPriority - b.rolloutPriority || a.displayName.localeCompare(b.displayName),
    )
    .map((n) => {
      const endpoint = n[environment];
      const report = snapshot.reports.find((r) => r.chainId === endpoint.chainId);
      const outcome = (prefix: string): ProbeOutcome | "missing" => {
        const matching = report?.results.filter((r) => r.probe.startsWith(prefix)) ?? [];
        if (matching.length === 0) return "missing";
        if (matching.every((r) => r.outcome === "supported")) return "supported";
        return matching.some((r) => r.outcome === "error") ? "error" : "unsupported";
      };
      return {
        key: n.key,
        name: n.displayName,
        chainId: endpoint.chainId,
        chainName: endpoint.name,
        execution: n.features.execution,
        probes: { bn254: outcome("bn254."), push0: outcome("PUSH0"), tstore: outcome("TSTORE") },
        probeSummary: report ? summarizeProbe(report) : "unreachable",
        probeDetail: report?.results.find((r) => r.outcome !== "supported")?.detail,
        deployment: getDeployment(endpoint.chainId).status,
      };
    });
}

export function probedAt(environment: Environment): string {
  return PROBE_SNAPSHOTS[environment].probedAt;
}
