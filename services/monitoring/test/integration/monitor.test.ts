// Incident drill against a real local deployment: the guardian pauses deposits, the monitor must alert,
// then report resolution when the pause is lifted.
import { createWalletClient, http, keccak256, toHex, type Address } from "viem";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CipherClient, emergencyPauseManagerAbi, type CipherAddresses } from "@cipher-protocol/sdk";
import {
  ANVIL_ACCOUNT,
  startLocalChain,
  type LocalChain,
} from "../../../../tests/helpers/anvil.js";
import { Monitor, type Alert, type AlertSink } from "../../src/index.js";

let chain: LocalChain;
beforeAll(async () => {
  chain = await startLocalChain(18_547, 31_341);
}, 120_000);
afterAll(() => chain?.stop());

class MemorySink implements AlertSink {
  alerts: Alert[] = [];
  async send(a: Alert) {
    this.alerts.push(a);
  }
}

describe("Monitor incident drill", () => {
  it("alerts once on pause, stays quiet while paused, and resolves on unpause", async () => {
    const client = new CipherClient({
      chainId: chain.chainId,
      rpcUrl: chain.rpcUrl,
      addresses: chain.addresses as CipherAddresses,
    });
    const sink = new MemorySink();
    const monitor = new Monitor({ client, sinks: [sink], maxBlockAgeSec: 10_000_000 });

    expect(await monitor.tick()).toEqual([]);

    const wallet = createWalletClient({ account: ANVIL_ACCOUNT, transport: http(chain.rpcUrl) });
    const pause = chain.addresses["EmergencyPauseManager"] as Address;
    const send = async (
      functionName: "pauseDeposits" | "unpauseDeposits",
      args: readonly unknown[],
    ) => {
      const hash = await wallet.writeContract({
        chain: null,
        address: pause,
        abi: emergencyPauseManagerAbi,
        functionName,
        args: args as never,
      });
      await client.waitForTransaction(hash, { confirmations: 1 });
    };

    await send("pauseDeposits", [3600n, keccak256(toHex("drill-001"))]);
    const fired = await monitor.tick();
    expect(fired.map((a) => a.key)).toEqual(["protocol.paused"]);
    expect(fired[0]?.severity).toBe("warning");

    expect(await monitor.tick()).toEqual([]); // deduplicated

    await send("unpauseDeposits", []);
    const resolved = await monitor.tick();
    expect(resolved.map((a) => a.key)).toEqual(["protocol.paused.resolved"]);
    expect(sink.alerts).toHaveLength(2);
  }, 120_000);

  it("raises a critical alert when the RPC is unreachable", async () => {
    const client = new CipherClient({
      chainId: chain.chainId,
      rpcUrl: "http://127.0.0.1:1",
      addresses: {},
    });
    const monitor = new Monitor({ client, sinks: [] });
    const alerts = await monitor.tick();
    expect(alerts.map((a) => [a.key, a.severity])).toEqual([["rpc.unreachable", "critical"]]);
  });
});
