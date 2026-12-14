// Read-only public API. Configuration from the environment only (see services/api/README.md).
import pg from "pg";
import { z } from "zod";
import { PostgresEventStore, migrate } from "@cipher-protocol/indexer";
import { buildApp, type Role } from "./app.js";

const env = z
  .object({
    DATABASE_URL: z.string().url(),
    PORT: z.coerce.number().int().default(8080),
    HOST: z.string().default("127.0.0.1"),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
    ALLOWED_ORIGIN: z.string().url().optional(),
    // JSON map of sha256(token) hex -> roles, e.g. {"ab12...":["auditor"]}. Never put raw tokens here.
    API_TOKEN_ROLES: z.string().default("{}"),
  })
  .parse(process.env);

const tokenRoles = z
  .record(z.string().regex(/^[0-9a-f]{64}$/), z.array(z.enum(["auditor"])))
  .parse(JSON.parse(env.API_TOKEN_ROLES)) as Record<string, Role[]>;

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 8 });
await migrate(pool);
const app = await buildApp({
  store: new PostgresEventStore(pool),
  tokenRoles,
  rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE,
  ...(env.ALLOWED_ORIGIN ? { allowedOrigin: env.ALLOWED_ORIGIN } : {}),
  logger: true,
});
await app.listen({ port: env.PORT, host: env.HOST });
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => void app.close().then(() => pool.end()));
}
