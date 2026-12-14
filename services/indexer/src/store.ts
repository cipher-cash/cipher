/**
 * Event storage. Only public on-chain data is stored. Never add columns for IP addresses, user agents,
 * secrets, notes or anything not already public on-chain (docs/ARCHITECTURE.md section 4).
 */

export type PoolEventName = "Deposited" | "Withdrawn" | "Ragequit";

export interface StoredPoolEvent {
  chainId: number;
  contract: string;
  blockNumber: bigint;
  logIndex: number;
  txHash: string;
  eventName: PoolEventName;
  /** depositor (Deposited / Ragequit) or recipient (Withdrawn). Public on-chain data. */
  account: string;
  commitment: string | null;
  label: string | null;
  nullifierHash: string | null;
  value: bigint;
  fee: bigint;
  leafIndex: bigint | null;
}

export interface PoolStats {
  deposits: number;
  withdrawals: number;
  ragequits: number;
  lastIndexedBlock: bigint | null;
}

export interface EventQuery {
  chainId: number;
  contract: string;
  eventName?: PoolEventName;
  /** Return events strictly after this (blockNumber, logIndex) cursor. */
  after?: { blockNumber: bigint; logIndex: number };
  limit: number;
}

/** Minimal query interface satisfied by both `pg.Pool` and PGlite. */
export interface Queryable {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

export const MIGRATIONS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS index_cursors (
     chain_id INTEGER NOT NULL,
     contract TEXT NOT NULL,
     last_block NUMERIC(78,0) NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (chain_id, contract)
   )`,
  `CREATE TABLE IF NOT EXISTS pool_events (
     chain_id INTEGER NOT NULL,
     contract TEXT NOT NULL,
     block_number NUMERIC(78,0) NOT NULL,
     log_index INTEGER NOT NULL,
     tx_hash TEXT NOT NULL,
     event_name TEXT NOT NULL CHECK (event_name IN ('Deposited','Withdrawn','Ragequit')),
     account TEXT NOT NULL,
     commitment TEXT,
     label TEXT,
     nullifier_hash TEXT,
     value NUMERIC(78,0) NOT NULL,
     fee NUMERIC(78,0) NOT NULL,
     leaf_index NUMERIC(78,0),
     PRIMARY KEY (chain_id, contract, block_number, log_index)
   )`,
  `CREATE INDEX IF NOT EXISTS pool_events_by_name ON pool_events (chain_id, contract, event_name, block_number, log_index)`,
  `CREATE TABLE IF NOT EXISTS audit_log (
     id BIGSERIAL PRIMARY KEY,
     at TIMESTAMPTZ NOT NULL DEFAULT now(),
     actor TEXT NOT NULL,
     action TEXT NOT NULL,
     detail JSONB NOT NULL DEFAULT '{}'::jsonb
   )`,
];

export async function migrate(db: Queryable): Promise<void> {
  await db.query(MIGRATIONS[0]!);
  for (let version = 1; version < MIGRATIONS.length; version++) {
    const done = await db.query<{ version: number }>(
      "SELECT version FROM schema_migrations WHERE version = $1",
      [version],
    );
    if (done.rows.length > 0) continue;
    await db.query(MIGRATIONS[version]!);
    await db.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
  }
}

interface EventRow {
  chain_id: number;
  contract: string;
  block_number: string;
  log_index: number;
  tx_hash: string;
  event_name: PoolEventName;
  account: string;
  commitment: string | null;
  label: string | null;
  nullifier_hash: string | null;
  value: string;
  fee: string;
  leaf_index: string | null;
}

const fromRow = (r: EventRow): StoredPoolEvent => ({
  chainId: Number(r.chain_id),
  contract: r.contract,
  blockNumber: BigInt(r.block_number),
  logIndex: Number(r.log_index),
  txHash: r.tx_hash,
  eventName: r.event_name,
  account: r.account,
  commitment: r.commitment,
  label: r.label,
  nullifierHash: r.nullifier_hash,
  value: BigInt(r.value),
  fee: BigInt(r.fee),
  leafIndex: r.leaf_index === null ? null : BigInt(r.leaf_index),
});

/**
 * PostgreSQL store. Writes for one block range happen in a single transaction together with the cursor,
 * so a crash can never leave events without the cursor (or vice versa). Inserts are idempotent.
 */
export class PostgresEventStore {
  constructor(private readonly db: Queryable) {}

  async getCursor(chainId: number, contract: string): Promise<bigint | null> {
    const r = await this.db.query<{ last_block: string }>(
      "SELECT last_block FROM index_cursors WHERE chain_id = $1 AND contract = $2",
      [chainId, contract.toLowerCase()],
    );
    return r.rows[0] ? BigInt(r.rows[0].last_block) : null;
  }

  async saveBatch(
    chainId: number,
    contract: string,
    events: readonly StoredPoolEvent[],
    lastBlock: bigint,
  ): Promise<void> {
    const c = contract.toLowerCase();
    await this.db.query("BEGIN");
    try {
      for (const e of events) {
        await this.db.query(
          `INSERT INTO pool_events (chain_id, contract, block_number, log_index, tx_hash, event_name, account,
             commitment, label, nullifier_hash, value, fee, leaf_index)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (chain_id, contract, block_number, log_index) DO NOTHING`,
          [
            chainId,
            c,
            e.blockNumber.toString(),
            e.logIndex,
            e.txHash,
            e.eventName,
            e.account.toLowerCase(),
            e.commitment,
            e.label,
            e.nullifierHash,
            e.value.toString(),
            e.fee.toString(),
            e.leafIndex?.toString() ?? null,
          ],
        );
      }
      await this.db.query(
        `INSERT INTO index_cursors (chain_id, contract, last_block) VALUES ($1, $2, $3)
         ON CONFLICT (chain_id, contract) DO UPDATE SET last_block = EXCLUDED.last_block, updated_at = now()
         WHERE index_cursors.last_block < EXCLUDED.last_block`,
        [chainId, c, lastBlock.toString()],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }

  async listEvents(q: EventQuery): Promise<StoredPoolEvent[]> {
    const params: unknown[] = [q.chainId, q.contract.toLowerCase()];
    let where = "chain_id = $1 AND contract = $2";
    if (q.eventName) {
      params.push(q.eventName);
      where += ` AND event_name = $${params.length}`;
    }
    if (q.after) {
      params.push(q.after.blockNumber.toString(), q.after.logIndex);
      where += ` AND (block_number, log_index) > ($${params.length - 1}::numeric, $${params.length}::integer)`;
    }
    params.push(Math.min(Math.max(q.limit, 1), 500));
    const r = await this.db.query<EventRow>(
      `SELECT * FROM pool_events WHERE ${where} ORDER BY block_number, log_index LIMIT $${params.length}`,
      params,
    );
    return r.rows.map(fromRow);
  }

  async stats(chainId: number, contract: string): Promise<PoolStats> {
    const c = contract.toLowerCase();
    const r = await this.db.query<{ event_name: PoolEventName; n: string }>(
      "SELECT event_name, COUNT(*)::text AS n FROM pool_events WHERE chain_id = $1 AND contract = $2 GROUP BY event_name",
      [chainId, c],
    );
    const count = (name: PoolEventName) =>
      Number(r.rows.find((x) => x.event_name === name)?.n ?? 0);
    return {
      deposits: count("Deposited"),
      withdrawals: count("Withdrawn"),
      ragequits: count("Ragequit"),
      lastIndexedBlock: await this.getCursor(chainId, c),
    };
  }

  async appendAudit(
    actor: string,
    action: string,
    detail: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.query("INSERT INTO audit_log (actor, action, detail) VALUES ($1, $2, $3)", [
      actor,
      action,
      JSON.stringify(detail),
    ]);
  }

  async listAudit(
    limit: number,
  ): Promise<{ at: string; actor: string; action: string; detail: unknown }[]> {
    const r = await this.db.query<{
      at: Date | string;
      actor: string;
      action: string;
      detail: unknown;
    }>("SELECT at, actor, action, detail FROM audit_log ORDER BY id DESC LIMIT $1", [
      Math.min(Math.max(limit, 1), 500),
    ]);
    return r.rows.map((x) => ({ ...x, at: new Date(x.at).toISOString() }));
  }
}
