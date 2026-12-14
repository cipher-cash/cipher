import { NETWORKS } from "@cipher-protocol/chain-config";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PostgresEventStore, migrate, type Queryable } from "@cipher-protocol/indexer";
import { buildApp } from "../src/index.js";

const POOL = "0x00000000000000000000000000000000000000aa";
const AUDITOR_TOKEN = "test-auditor-token";
const READER_TOKEN = "test-reader-token";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

let app: FastifyInstance;
let store: PostgresEventStore;

beforeEach(async () => {
  const db = new PGlite();
  await migrate(db as unknown as Queryable);
  store = new PostgresEventStore(db as unknown as Queryable);
  await store.saveBatch(
    84_532,
    POOL,
    [1n, 2n, 3n].map((b) => ({
      chainId: 84_532,
      contract: POOL,
      blockNumber: b,
      logIndex: 0,
      txHash: `0x${b.toString(16).padStart(64, "0")}`,
      eventName: b === 3n ? ("Withdrawn" as const) : ("Deposited" as const),
      account: "0x00000000000000000000000000000000000000bb",
      commitment: "1",
      label: "2",
      nullifierHash: null,
      value: 10n ** 24n,
      fee: 0n,
      leafIndex: b,
    })),
    3n,
  );
  app = await buildApp({
    store,
    tokenRoles: { [sha(AUDITOR_TOKEN)]: ["auditor"], [sha(READER_TOKEN)]: [] },
    rateLimitPerMinute: 30,
    allowedOrigin: "https://app.example",
  });
});

afterEach(() => app.close());

describe("public API", () => {
  it("health and security headers", async () => {
    const r = await app.inject("/health");
    expect(r.statusCode).toBe(200);
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    expect(r.headers["access-control-allow-origin"]).toBe("https://app.example");
  });

  it("lists every registry network with honest deployment status", async () => {
    const r = await app.inject("/v1/networks");
    const body = r.json() as { mainnet: { deployment: string } }[];
    expect(body).toHaveLength(NETWORKS.length);
    expect(body.every((n) => n.mainnet.deployment === "not-deployed")).toBe(true);
  });

  it("returns 404 for unsupported chains and 400 for bad input", async () => {
    expect((await app.inject("/v1/networks/999999")).statusCode).toBe(404);
    expect((await app.inject("/v1/networks/abc")).statusCode).toBe(400);
    expect((await app.inject(`/v1/pools/84532/not-an-address/events`)).statusCode).toBe(400);
    expect((await app.inject(`/v1/pools/84532/${POOL}/events?limit=10000`)).statusCode).toBe(400);
    expect((await app.inject(`/v1/pools/84532/${POOL}/events?afterBlock=1`)).statusCode).toBe(400);
    expect((await app.inject(`/v1/pools/999999/${POOL}/stats`)).statusCode).toBe(404);
  });

  it("paginates events and serializes big integers as strings", async () => {
    const first = (await app.inject(`/v1/pools/84532/${POOL}/events?limit=2`)).json();
    expect(first.events).toHaveLength(2);
    expect(first.events[0].value).toBe("1000000000000000000000000");
    const second = (
      await app.inject(
        `/v1/pools/84532/${POOL}/events?limit=2&afterBlock=${first.next.afterBlock}&afterLogIndex=${first.next.afterLogIndex}`,
      )
    ).json();
    expect(second.events.map((e: { event: string }) => e.event)).toEqual(["Withdrawn"]);
    expect(second.next).toBeNull();
  });

  it("reports counts only, never TVL", async () => {
    const s = (await app.inject(`/v1/pools/84532/${POOL}/stats`)).json();
    expect(s).toEqual({ deposits: 2, withdrawals: 1, ragequits: 0, lastIndexedBlock: "3" });
  });

  it("enforces role-based access on the audit log and audits each read", async () => {
    expect((await app.inject("/v1/admin/audit-log")).statusCode).toBe(401);
    expect(
      (await app.inject({ url: "/v1/admin/audit-log", headers: { authorization: "Bearer wrong" } }))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          url: "/v1/admin/audit-log",
          headers: { authorization: `Bearer ${READER_TOKEN}` },
        })
      ).statusCode,
    ).toBe(403);
    const ok = await app.inject({
      url: "/v1/admin/audit-log",
      headers: { authorization: `Bearer ${AUDITOR_TOKEN}` },
    });
    expect(ok.statusCode).toBe(200);
    const entries = ok.json().entries as { actor: string; action: string }[];
    expect(entries[0]?.action).toBe("audit-log.read");
    expect(entries[0]?.actor).not.toContain(AUDITOR_TOKEN);
  });

  it("rate limits", async () => {
    let limited = 0;
    for (let i = 0; i < 40; i++) if ((await app.inject("/health")).statusCode === 429) limited++;
    expect(limited).toBeGreaterThan(0);
  });
});
