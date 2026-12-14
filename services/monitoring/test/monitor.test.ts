import { describe, expect, it } from "vitest";
import type { CipherClient, ProtocolStatus } from "@cipher-protocol/sdk";
import { Monitor, WebhookSink } from "../src/index.js";

function fakeClient(state: {
  status: Partial<ProtocolStatus>;
  blockTs: bigint;
  fail?: boolean;
}): CipherClient {
  return {
    chainId: 84_532,
    isDeployed: () => true,
    assertChain: async () => {
      if (state.fail) throw new Error("connect ECONNREFUSED");
    },
    publicClient: {
      getBlock: async () => ({ timestamp: state.blockTs }),
      getBlockNumber: async () => 1_000n,
    },
    getProtocolStatus: async () =>
      ({
        depositsPaused: false,
        canonicalChain: true,
        feeBps: 10,
        associationRootCount: 0n,
        screeningOracle: "0x0000000000000000000000000000000000000000",
        pausedUntil: 0n,
        ...state.status,
      }) as ProtocolStatus,
  } as unknown as CipherClient;
}

const NOW = new Date("2026-12-13T00:00:00Z");
const nowSec = BigInt(NOW.getTime() / 1000);

describe("Monitor", () => {
  it("detects a stale chain and resolves when blocks resume", async () => {
    const state = { status: {}, blockTs: nowSec - 3_600n };
    const m = new Monitor({
      client: fakeClient(state),
      sinks: [],
      maxBlockAgeSec: 300,
      now: () => NOW,
    });
    expect((await m.tick()).map((a) => a.key)).toEqual(["rpc.stale"]);
    state.blockTs = nowSec;
    expect((await m.tick()).map((a) => a.key)).toEqual(["rpc.stale.resolved"]);
  });

  it("reports configuration changes as notes", async () => {
    const state: { status: Partial<ProtocolStatus>; blockTs: bigint } = {
      status: { feeBps: 10 },
      blockTs: nowSec,
    };
    const m = new Monitor({ client: fakeClient(state), sinks: [], now: () => NOW });
    await m.tick();
    state.status = { feeBps: 25, associationRootCount: 1n };
    const keys = (await m.tick()).map((a) => a.key);
    expect(keys).toEqual(["protocol.fee-changed", "protocol.asp-root"]);
  });

  it("alerts on indexer lag", async () => {
    const m = new Monitor({
      client: fakeClient({ status: {}, blockTs: nowSec }),
      sinks: [],
      now: () => NOW,
      indexerCursor: async () => 100n,
      maxIndexerLagBlocks: 500n,
    });
    expect((await m.tick()).map((a) => a.key)).toEqual(["indexer.lag"]);
  });

  it("keeps working when a sink fails", async () => {
    const m = new Monitor({
      client: fakeClient({ status: { depositsPaused: true }, blockTs: nowSec }),
      sinks: [{ send: async () => Promise.reject(new Error("sink down")) }],
      now: () => NOW,
    });
    expect((await m.tick()).map((a) => a.key)).toEqual(["protocol.paused"]);
  });

  it("refuses plain-http webhooks", () => {
    expect(() => new WebhookSink("http://alerts.example.com/hook")).toThrow(/https/);
    expect(() => new WebhookSink("https://alerts.example.com/hook")).not.toThrow();
  });
});
