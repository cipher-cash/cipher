// End-to-end: real anvil chain + real deployment script + real Postgres engine (PGlite).
import { PGlite } from "@electric-sql/pglite";
import { createPublicClient, createWalletClient, http, parseEther, type Address } from "viem";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { privacyPoolCoreAbi } from "@cipher-protocol/sdk";
import {
  ANVIL_ACCOUNT,
  startLocalChain,
  type LocalChain,
} from "../../../../tests/helpers/anvil.js";
import { PoolIndexer, PostgresEventStore, migrate, type Queryable } from "../../src/index.js";

let chain: LocalChain;

beforeAll(async () => {
  chain = await startLocalChain(18_546, 31_340);
}, 120_000);
afterAll(() => chain?.stop());

describe("PoolIndexer", () => {
  it("indexes deposits up to the safe head and resumes from its cursor", async () => {
    const db = new PGlite();
    await migrate(db as unknown as Queryable);
    const store = new PostgresEventStore(db as unknown as Queryable);
    const client = createPublicClient({ transport: http(chain.rpcUrl) });
    const wallet = createWalletClient({ account: ANVIL_ACCOUNT, transport: http(chain.rpcUrl) });
    const pool = chain.addresses["PrivacyPool.NATIVE"] as Address;

    for (const pre of [11n, 22n]) {
      const hash = await wallet.writeContract({
        chain: null,
        address: pool,
        abi: privacyPoolCoreAbi,
        functionName: "deposit",
        args: [parseEther("0.1"), pre],
        value: parseEther("0.1"),
      });
      await client.waitForTransactionReceipt({ hash });
    }

    // anvil supports the finalized tag, so fresh deposits must NOT be indexed yet (reorg safety).
    const indexer = new PoolIndexer({
      chainId: chain.chainId,
      pool,
      client,
      store,
      startBlock: 0n,
      batchSize: 3n,
      fallbackConfirmations: 0,
    });
    await indexer.syncOnce();
    expect((await store.stats(chain.chainId, pool)).deposits).toBe(0);

    // Mine past the finality window; now both deposits are final and indexed.
    await client.request({ method: "anvil_mine" as never, params: ["0x80"] as never });
    const first = await indexer.syncOnce();
    expect(first?.events).toBe(2);

    const events = await store.listEvents({ chainId: chain.chainId, contract: pool, limit: 10 });
    expect(events.map((e) => e.eventName)).toEqual(["Deposited", "Deposited"]);
    expect(events[0]?.account).toBe(ANVIL_ACCOUNT.toLowerCase());
    expect(events.map((e) => e.leafIndex)).toEqual([0n, 1n]);

    // Nothing new: no duplicate rows.
    await indexer.syncOnce();
    expect((await store.stats(chain.chainId, pool)).deposits).toBe(2);
  }, 120_000);

  it("refuses to index when the RPC serves a different chain", async () => {
    const db = new PGlite();
    await migrate(db as unknown as Queryable);
    const indexer = new PoolIndexer({
      chainId: 1,
      pool: chain.addresses["PrivacyPool.NATIVE"] as Address,
      client: createPublicClient({ transport: http(chain.rpcUrl) }),
      store: new PostgresEventStore(db as unknown as Queryable),
      startBlock: 0n,
    });
    await expect(indexer.syncOnce()).rejects.toThrow(/expected 1/);
  });
});
