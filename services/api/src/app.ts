import { createHash, timingSafeEqual } from "node:crypto";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { getAddress, isAddress } from "viem";
import { z } from "zod";
import { NETWORKS, findChain, getDeployment, listNetworks } from "@cipher-protocol/chain-config";
import type { PostgresEventStore, StoredPoolEvent } from "@cipher-protocol/indexer";

export type Role = "auditor";

export interface ApiOptions {
  store: PostgresEventStore;
  /** sha256(hex) of each bearer token mapped to its roles. Raw tokens are never stored or logged. */
  tokenRoles?: Record<string, Role[]>;
  rateLimitPerMinute?: number;
  allowedOrigin?: string;
  logger?: boolean;
  /** Extra chain ids served by the API (e.g. a local anvil chain in development). */
  extraChainIds?: number[];
}

const chainParam = z.object({ chainId: z.coerce.number().int().positive() });
const poolParams = chainParam.extend({
  address: z.string().refine((a) => isAddress(a, { strict: false }), "invalid address"),
});
const eventsQuery = z.object({
  event: z.enum(["Deposited", "Withdrawn", "Ragequit"]).optional(),
  afterBlock: z.coerce.bigint().nonnegative().optional(),
  afterLogIndex: z.coerce.number().int().nonnegative().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success)
    throw new HttpError(400, "BAD_REQUEST", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

const serializeEvent = (e: StoredPoolEvent) => ({
  blockNumber: e.blockNumber.toString(),
  logIndex: e.logIndex,
  txHash: e.txHash,
  event: e.eventName,
  account: e.account,
  commitment: e.commitment,
  label: e.label,
  nullifierHash: e.nullifierHash,
  value: e.value.toString(),
  fee: e.fee.toString(),
  leafIndex: e.leafIndex?.toString() ?? null,
});

const sha256 = (s: string) => createHash("sha256").update(s).digest();

export async function buildApp(o: ApiOptions): Promise<FastifyInstance> {
  const app = Fastify({
    // Request logging is replaced by the onResponse hook below, which never records IPs or headers.
    logger: o.logger ? { level: "info", redact: ["req.headers", "req.remoteAddress"] } : false,
    disableRequestLogging: true,
    trustProxy: false,
    bodyLimit: 1024,
  });

  const supportedChains = new Set([
    ...NETWORKS.flatMap((n) => [n.mainnet.chainId, n.testnet.chainId]),
    ...(o.extraChainIds ?? []),
  ]);
  const tokenTable = Object.entries(o.tokenRoles ?? {}).map(([hash, roles]) => ({
    hash: Buffer.from(hash, "hex"),
    roles,
  }));

  await app.register(rateLimit, {
    max: o.rateLimitPerMinute ?? 120,
    timeWindow: "1 minute",
    // In-memory only; client addresses are never persisted or logged.
  });

  app.addHook("onSend", async (_req, reply) => {
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "no-referrer");
    reply.header("cache-control", "no-store");
    if (o.allowedOrigin) reply.header("access-control-allow-origin", o.allowedOrigin);
  });

  app.addHook("onResponse", async (req, reply) => {
    app.log.info({
      method: req.method,
      route: req.routeOptions.url,
      status: reply.statusCode,
      ms: Math.round(reply.elapsedTime),
    });
  });

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof HttpError)
      return reply.status(err.status).send({ error: err.code, message: err.message });
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 429)
      return reply.status(429).send({ error: "RATE_LIMITED", message: "Too many requests" });
    app.log.error({ err: err instanceof Error ? err.message : String(err) }, "unhandled");
    return reply.status(500).send({ error: "INTERNAL", message: "Internal error" });
  });

  const requireRole = (role: Role) => async (req: FastifyRequest) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const digest = sha256(token);
    const match =
      token &&
      tokenTable.find((t) => t.hash.length === digest.length && timingSafeEqual(t.hash, digest));
    if (!match) throw new HttpError(401, "UNAUTHORIZED", "Missing or invalid token");
    if (!match.roles.includes(role)) throw new HttpError(403, "FORBIDDEN", `Requires role ${role}`);
    return digest.toString("hex").slice(0, 12); // stable, non-reversible actor id for the audit log
  };

  const requireChain = (chainId: number) => {
    if (!supportedChains.has(chainId))
      throw new HttpError(404, "UNSUPPORTED_CHAIN", `Chain ${chainId} is not supported`);
  };

  app.get("/health", async () => {
    await o.store.getCursor(0, "0x0000000000000000000000000000000000000000");
    return { status: "ok" };
  });

  app.get("/v1/networks", async () =>
    listNetworks().map((n) => ({
      key: n.key,
      name: n.displayName,
      mainnet: { chainId: n.mainnet.chainId, deployment: getDeployment(n.mainnet.chainId).status },
      testnet: { chainId: n.testnet.chainId, deployment: getDeployment(n.testnet.chainId).status },
      execution: n.features.execution,
      verifiedOnChain: n.features.verifiedOnChain,
    })),
  );

  app.get("/v1/networks/:chainId", async (req) => {
    const { chainId } = parse(chainParam, req.params);
    const resolved = findChain(chainId);
    if (!resolved)
      throw new HttpError(404, "UNSUPPORTED_CHAIN", `Chain ${chainId} is not supported`);
    return {
      key: resolved.network.key,
      name: resolved.endpoint.name,
      environment: resolved.endpoint.environment,
      explorer: resolved.endpoint.explorerUrl ?? null,
      nativeCurrency: resolved.endpoint.nativeCurrency,
      features: resolved.network.features,
      finality: resolved.network.finality,
      deployment: getDeployment(chainId),
    };
  });

  app.get("/v1/pools/:chainId/:address/events", async (req) => {
    const { chainId, address } = parse(poolParams, req.params);
    requireChain(chainId);
    const q = parse(eventsQuery, req.query);
    if ((q.afterBlock === undefined) !== (q.afterLogIndex === undefined)) {
      throw new HttpError(400, "BAD_REQUEST", "afterBlock and afterLogIndex must be used together");
    }
    const events = await o.store.listEvents({
      chainId,
      contract: getAddress(address),
      limit: q.limit,
      ...(q.event ? { eventName: q.event } : {}),
      ...(q.afterBlock !== undefined
        ? { after: { blockNumber: q.afterBlock, logIndex: q.afterLogIndex! } }
        : {}),
    });
    const last = events.at(-1);
    return {
      events: events.map(serializeEvent),
      next:
        events.length === q.limit && last
          ? { afterBlock: last.blockNumber.toString(), afterLogIndex: last.logIndex }
          : null,
    };
  });

  app.get("/v1/pools/:chainId/:address/stats", async (req) => {
    const { chainId, address } = parse(poolParams, req.params);
    requireChain(chainId);
    const s = await o.store.stats(chainId, getAddress(address));
    // Counts of indexed (finalized) events only. No TVL or USD figures are derived here.
    return { ...s, lastIndexedBlock: s.lastIndexedBlock?.toString() ?? null };
  });

  app.get("/v1/admin/audit-log", async (req: FastifyRequest, reply: FastifyReply) => {
    const actor = await requireRole("auditor")(req);
    const { limit } = parse(
      z.object({ limit: z.coerce.number().int().min(1).max(500).default(50) }),
      req.query,
    );
    await o.store.appendAudit(`api:${actor}`, "audit-log.read", { limit });
    return reply.send({ entries: await o.store.listAudit(limit) });
  });

  return app;
}
