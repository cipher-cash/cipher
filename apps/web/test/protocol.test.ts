import { describe, expect, it } from "vitest";
import { loadPoolEvents, loadProtocolStatus } from "@/lib/protocol";
import { SUPPORTED_CHAINS } from "@/lib/wagmi";

describe("data loaders never fabricate data", () => {
  it("reports an explicit empty state for undeployed networks", async () => {
    expect(await loadProtocolStatus(84_532)).toEqual({
      state: "empty",
      reason: "CIPHER contracts are not deployed on this network yet.",
    });
  });

  it("reports unsupported networks", async () => {
    expect((await loadProtocolStatus(999_999)).state).toBe("empty");
  });

  it("reports missing API configuration instead of showing fake activity", async () => {
    const r = await loadPoolEvents(84_532);
    expect(r.state).toBe("empty");
  });
});

describe("wallet configuration", () => {
  it("exposes all 24 supported chains, testnets first", () => {
    expect(SUPPORTED_CHAINS).toHaveLength(24);
    expect(SUPPORTED_CHAINS.slice(0, 12).every((c) => c.testnet)).toBe(true);
  });
});
