import { describe, expect, it } from "vitest";
import { buildMatrixRows } from "@/lib/networks";

/** Testnets with a generated deployment manifest (deployments/<network>/<chainId>.json). */
const LIVE = new Set([84532, 421614, 1301, 11155111, 11155420, 763373, 999999999]);

describe("buildMatrixRows", () => {
  it.each(["testnet", "mainnet"] as const)("lists all 26 networks for %s", (env) => {
    const rows = buildMatrixRows(env);
    expect(rows).toHaveLength(26);
    expect(new Set(rows.map((r) => r.chainId)).size).toBe(26);
  });

  it("reports only deployments present in a generated manifest (Sepolia)", () => {
    for (const r of [...buildMatrixRows("testnet"), ...buildMatrixRows("mainnet")]) {
      expect(r.deployment).toBe(LIVE.has(r.chainId) ? "testnet-deployed" : "not-deployed");
    }
  });

  it("surfaces probe failures instead of hiding them", () => {
    const zk = buildMatrixRows("testnet").find((r) => r.key === "zksync")!;
    expect(zk.probeSummary).toBe("unreachable");
    expect(zk.probeDetail).toMatch(/expected 300/);
    expect(zk.probes.bn254).toBe("missing");
  });
});
