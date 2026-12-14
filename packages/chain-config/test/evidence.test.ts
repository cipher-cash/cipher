import { describe, expect, it } from "vitest";
import { NETWORKS, PROBE_SNAPSHOTS, summarizeProbe } from "../src/index.js";

describe("recorded probe evidence", () => {
  it.each(["mainnet", "testnet"] as const)(
    "%s snapshot covers every network with matching chain ids",
    (env) => {
      const snap = PROBE_SNAPSHOTS[env];
      expect(snap.environment).toBe(env);
      expect(Number.isNaN(Date.parse(snap.probedAt))).toBe(false);
      for (const n of NETWORKS) {
        const report = snap.reports.find((r) => r.network === n.key);
        expect(report?.chainId).toBe(n[env].chainId);
      }
    },
  );

  it("classifies reports", () => {
    expect(summarizeProbe({ chainId: 1, results: [{ probe: "x", outcome: "supported" }] })).toBe(
      "all-supported",
    );
    expect(summarizeProbe({ chainId: 1, results: [{ probe: "x", outcome: "unsupported" }] })).toBe(
      "partial",
    );
    expect(
      summarizeProbe({ chainId: 1, results: [{ probe: "eth_chainId", outcome: "error" }] }),
    ).toBe("unreachable");
    expect(summarizeProbe({ chainId: 1, results: [] })).toBe("unreachable");
  });
});
