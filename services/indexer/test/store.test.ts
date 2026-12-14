// Runs the real SQL against an embedded PostgreSQL (PGlite), not a mock.
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  MIGRATIONS,
  PostgresEventStore,
  migrate,
  type Queryable,
  type StoredPoolEvent,
} from "../src/index.js";

const POOL = "0x00000000000000000000000000000000000000Aa";

function event(
  block: bigint,
  logIndex: number,
  over: Partial<StoredPoolEvent> = {},
): StoredPoolEvent {
  return {
    chainId: 1,
    contract: POOL,
    blockNumber: block,
    logIndex,
    txHash: `0x${block.toString(16).padStart(64, "0")}`,
    eventName: "Deposited",
    account: "0x00000000000000000000000000000000000000Bb",
    commitment: "123",
    label: "456",
    nullifierHash: null,
    value: 10n ** 30n, // exceeds JS number and int64 ranges on purpose
    fee: 0n,
    leafIndex: 0n,
    ...over,
  };
}

let db: PGlite;
let store: PostgresEventStore;

beforeEach(async () => {
  db = new PGlite();
  await migrate(db as unknown as Queryable);
  store = new PostgresEventStore(db as unknown as Queryable);
});

describe("PostgresEventStore", () => {
  it("migrations are idempotent", async () => {
    await migrate(db as unknown as Queryable);
    const r = await db.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM schema_migrations");
    expect(r.rows[0]?.n).toBe(MIGRATIONS.length - 1); // entry 0 creates the migrations table itself
  });

  it("stores events with their cursor atomically and idempotently", async () => {
    await store.saveBatch(1, POOL, [event(10n, 0), event(10n, 1)], 20n);
    await store.saveBatch(1, POOL, [event(10n, 0)], 20n); // replay
    const events = await store.listEvents({ chainId: 1, contract: POOL, limit: 10 });
    expect(events).toHaveLength(2);
    expect(events[0]?.value).toBe(10n ** 30n);
    expect(await store.getCursor(1, POOL)).toBe(20n);
  });

  it("never moves the cursor backwards", async () => {
    await store.saveBatch(1, POOL, [], 50n);
    await store.saveBatch(1, POOL, [], 40n);
    expect(await store.getCursor(1, POOL)).toBe(50n);
  });

  it("rolls back events when the batch fails", async () => {
    const bad = event(11n, 0, { eventName: "Bogus" as never });
    await expect(store.saveBatch(1, POOL, [event(11n, 1), bad], 30n)).rejects.toThrow();
    expect(await store.listEvents({ chainId: 1, contract: POOL, limit: 10 })).toHaveLength(0);
    expect(await store.getCursor(1, POOL)).toBeNull();
  });

  it("paginates with a (block, logIndex) cursor and filters by event", async () => {
    await store.saveBatch(
      1,
      POOL,
      [event(1n, 0), event(1n, 1), event(2n, 0, { eventName: "Withdrawn" }), event(3n, 0)],
      3n,
    );
    const page = await store.listEvents({
      chainId: 1,
      contract: POOL,
      after: { blockNumber: 1n, logIndex: 0 },
      limit: 2,
    });
    expect(page.map((e) => [e.blockNumber, e.logIndex])).toEqual([
      [1n, 1],
      [2n, 0],
    ]);
    const withdrawals = await store.listEvents({
      chainId: 1,
      contract: POOL,
      eventName: "Withdrawn",
      limit: 10,
    });
    expect(withdrawals).toHaveLength(1);
    expect(await store.stats(1, POOL)).toEqual({
      deposits: 3,
      withdrawals: 1,
      ragequits: 0,
      lastIndexedBlock: 3n,
    });
  });

  it("treats SQL-looking input as data", async () => {
    await store.saveBatch(
      1,
      POOL,
      [event(5n, 0, { commitment: "1'); DROP TABLE pool_events; --" })],
      5n,
    );
    const [e] = await store.listEvents({ chainId: 1, contract: POOL, limit: 1 });
    expect(e?.commitment).toContain("DROP TABLE");
  });

  it("keeps an append-only audit log", async () => {
    await store.appendAudit("indexer", "cursor-reset", { chainId: 1 });
    const [entry] = await store.listAudit(10);
    expect(entry).toMatchObject({
      actor: "indexer",
      action: "cursor-reset",
      detail: { chainId: 1 },
    });
  });
});
