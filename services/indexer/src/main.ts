// Indexer entrypoint. Configuration comes from the environment only (see services/indexer/README.md).
import pg from "pg";
import { createPublicClient, getAddress, http } from "viem";
import { z } from "zod";
import { resolveRpcUrl } from "@cipher-protocol/chain-config";
import { PoolIndexer } from "./indexer.js";
import { PostgresEventStore, migrate } from "./store.js";

const env = z
  .object({
    DATABASE_URL: z.string().url(),
    CHAIN_ID: z.coerce.number().int().positive(),
    POOL_ADDRESS: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
    START_BLOCK: z.coerce.bigint().nonnegative(),
    POLL_INTERVAL_MS: z.coerce.number().int().min(1_000).default(12_000),
  })
  .parse(process.env);

// Structured JSON logs; never log request metadata or secrets.
const log = (msg: string, data: Record<string, unknown> = {}) =>
  console.log(
    JSON.stringify({
      level: "info",
      service: "indexer",
      msg,
      ...data,
      time: new Date().toISOString(),
    }),
  );

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 4 });
await migrate(pool);
const indexer = new PoolIndexer({
  chainId: env.CHAIN_ID,
  pool: getAddress(env.POOL_ADDRESS),
  client: createPublicClient({ transport: http(resolveRpcUrl(env.CHAIN_ID, process.env)) }),
  store: new PostgresEventStore(pool),
  startBlock: env.START_BLOCK,
  log,
});

const controller = new AbortController();
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => controller.abort());
log("starting", { chainId: env.CHAIN_ID });
await indexer.run(controller.signal, env.POLL_INTERVAL_MS);
await pool.end();
