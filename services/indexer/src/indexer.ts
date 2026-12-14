import type { Address, PublicClient } from "viem";
import { findChain } from "@cipher-protocol/chain-config";
import { parsePoolLogs, type PoolEvent } from "@cipher-protocol/sdk";
import type { PostgresEventStore, StoredPoolEvent } from "./store.js";

export interface IndexerOptions {
  chainId: number;
  pool: Address;
  client: PublicClient;
  store: PostgresEventStore;
  /** First block to scan when no cursor exists (the pool deployment block). */
  startBlock: bigint;
  /** Max blocks per eth_getLogs request. Many public RPCs cap this around 1k–10k. */
  batchSize?: bigint;
  /** Used only when the RPC does not support the `finalized` tag. */
  fallbackConfirmations?: number;
  log?: (msg: string, data?: Record<string, unknown>) => void;
}

export interface SyncResult {
  fromBlock: bigint;
  toBlock: bigint;
  events: number;
}

/**
 * Indexes PrivacyPoolCore events up to the chain's FINALIZED block, so stored data is never subject to
 * reorgs. Idempotent: re-running a range never duplicates events.
 */
export class PoolIndexer {
  private readonly batchSize: bigint;
  private readonly fallbackConfirmations: number;
  private readonly log: NonNullable<IndexerOptions["log"]>;

  constructor(private readonly o: IndexerOptions) {
    this.batchSize = o.batchSize ?? 2_000n;
    this.fallbackConfirmations =
      o.fallbackConfirmations ?? findChain(o.chainId)?.network.finality.fallbackConfirmations ?? 64;
    this.log = o.log ?? (() => {});
  }

  async safeHead(): Promise<bigint> {
    try {
      const block = await this.o.client.getBlock({ blockTag: "finalized" });
      return block.number;
    } catch {
      const latest = await this.o.client.getBlockNumber();
      const head = latest - BigInt(this.fallbackConfirmations);
      return head < 0n ? -1n : head;
    }
  }

  async syncOnce(): Promise<SyncResult | null> {
    const actual = await this.o.client.getChainId();
    if (actual !== this.o.chainId)
      throw new Error(`RPC serves chain ${actual}, expected ${this.o.chainId}`);

    const cursor = await this.o.store.getCursor(this.o.chainId, this.o.pool);
    const from = cursor === null ? this.o.startBlock : cursor + 1n;
    const head = await this.safeHead();
    if (head < from) return null;

    let total = 0;
    for (let start = from; start <= head; start += this.batchSize) {
      const end = start + this.batchSize - 1n < head ? start + this.batchSize - 1n : head;
      const logs = await this.o.client.getLogs({
        address: this.o.pool,
        fromBlock: start,
        toBlock: end,
      });
      const events = parsePoolLogs(logs).map((e) => toStored(this.o.chainId, this.o.pool, e));
      await this.o.store.saveBatch(this.o.chainId, this.o.pool, events, end);
      total += events.length;
      this.log("indexed range", {
        chainId: this.o.chainId,
        from: start.toString(),
        to: end.toString(),
        events: events.length,
      });
    }
    return { fromBlock: from, toBlock: head, events: total };
  }

  /** Poll until `signal` aborts. Errors are logged and retried with backoff; the cursor guarantees progress. */
  async run(signal: AbortSignal, intervalMs = 12_000): Promise<void> {
    let backoff = intervalMs;
    while (!signal.aborted) {
      try {
        await this.syncOnce();
        backoff = intervalMs;
      } catch (err) {
        backoff = Math.min(backoff * 2, 5 * 60_000);
        this.log("sync failed", {
          error: err instanceof Error ? err.message : String(err),
          retryInMs: backoff,
        });
      }
      await new Promise((r) => setTimeout(r, backoff));
    }
  }
}

function toStored(chainId: number, pool: Address, e: PoolEvent): StoredPoolEvent {
  const base = {
    chainId,
    contract: pool,
    blockNumber: e.blockNumber,
    logIndex: e.logIndex,
    txHash: e.transactionHash,
  };
  switch (e.eventName) {
    case "Deposited":
      return {
        ...base,
        eventName: "Deposited",
        account: e.args.depositor,
        commitment: e.args.commitment.toString(),
        label: e.args.label.toString(),
        nullifierHash: null,
        value: e.args.value,
        fee: 0n,
        leafIndex: e.args.leafIndex,
      };
    case "Withdrawn":
      return {
        ...base,
        eventName: "Withdrawn",
        account: e.args.recipient,
        commitment: e.args.newCommitment.toString(),
        label: null,
        nullifierHash: e.args.nullifierHash.toString(),
        value: e.args.withdrawnValue,
        fee: e.args.fee,
        leafIndex: e.args.leafIndex,
      };
    case "Ragequit":
      return {
        ...base,
        eventName: "Ragequit",
        account: e.args.depositor,
        commitment: null,
        label: e.args.label.toString(),
        nullifierHash: e.args.nullifierHash.toString(),
        value: e.args.value,
        fee: 0n,
        leafIndex: null,
      };
  }
}
