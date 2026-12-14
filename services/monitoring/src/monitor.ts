import type { CipherClient, ProtocolStatus } from "@cipher-protocol/sdk";

export type Severity = "info" | "warning" | "critical";

export interface Alert {
  key: string;
  severity: Severity;
  chainId: number;
  message: string;
  data?: Record<string, string | number | boolean>;
  at: string;
}

export interface AlertSink {
  send(alert: Alert): Promise<void>;
}

/** Structured JSON to stdout (collected by the log pipeline). */
export class ConsoleSink implements AlertSink {
  async send(alert: Alert): Promise<void> {
    console.log(JSON.stringify({ level: alert.severity, service: "monitoring", ...alert }));
  }
}

/** POSTs alerts to an operator-configured webhook (e.g. PagerDuty / Slack relay). */
export class WebhookSink implements AlertSink {
  constructor(
    private readonly url: string,
    private readonly timeoutMs = 5_000,
  ) {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") {
      throw new Error("Webhook URL must use https");
    }
  }

  async send(alert: Alert): Promise<void> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(alert),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) throw new Error(`webhook responded ${res.status}`);
  }
}

export interface MonitorOptions {
  client: CipherClient;
  sinks: AlertSink[];
  /** Alert when the newest block is older than this (chain halted / RPC stale). */
  maxBlockAgeSec?: number;
  /** Optional indexer lag check: returns the indexer's last indexed block. */
  indexerCursor?: () => Promise<bigint | null>;
  maxIndexerLagBlocks?: bigint;
  now?: () => Date;
}

/**
 * Periodic health and protocol-state checks. Alerts fire on state transitions (not on every tick) to
 * avoid alert fatigue, and a "resolved" info alert is sent when a condition clears.
 */
export class Monitor {
  private readonly active = new Map<string, Alert>();
  private lastStatus: ProtocolStatus | undefined;

  constructor(private readonly o: MonitorOptions) {}

  async tick(): Promise<Alert[]> {
    const chainId = this.o.client.chainId;
    const firing: Omit<Alert, "at">[] = [];
    const notes: Omit<Alert, "at">[] = [];

    try {
      await this.o.client.assertChain();
      const block = await this.o.client.publicClient.getBlock({ blockTag: "latest" });
      const age = Math.floor(this.now().getTime() / 1000) - Number(block.timestamp);
      if (age > (this.o.maxBlockAgeSec ?? 300)) {
        firing.push({
          key: "rpc.stale",
          severity: "critical",
          chainId,
          message: `Latest block is ${age}s old`,
          data: { age },
        });
      }
    } catch (err) {
      firing.push({
        key: "rpc.unreachable",
        severity: "critical",
        chainId,
        message: `RPC check failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }

    if (this.o.client.isDeployed()) {
      try {
        const status = await this.o.client.getProtocolStatus();
        if (status.depositsPaused) {
          firing.push({
            key: "protocol.paused",
            severity: "warning",
            chainId,
            message: "Deposits are paused by the guardian",
            data: { pausedUntil: status.pausedUntil.toString() },
          });
        }
        if (!status.canonicalChain) {
          firing.push({
            key: "protocol.non-canonical",
            severity: "critical",
            chainId,
            message: "Chain id differs from deployment record",
          });
        }
        const prev = this.lastStatus;
        if (prev && prev.feeBps !== status.feeBps) {
          notes.push({
            key: "protocol.fee-changed",
            severity: "info",
            chainId,
            message: `Fee changed ${prev.feeBps} -> ${status.feeBps} bps`,
          });
        }
        if (prev && prev.associationRootCount !== status.associationRootCount) {
          notes.push({
            key: "protocol.asp-root",
            severity: "info",
            chainId,
            message: "New association root published",
          });
        }
        if (prev && prev.screeningOracle !== status.screeningOracle) {
          notes.push({
            key: "protocol.oracle-changed",
            severity: "warning",
            chainId,
            message: `Screening oracle set to ${status.screeningOracle}`,
          });
        }
        this.lastStatus = status;
      } catch (err) {
        firing.push({
          key: "protocol.unreadable",
          severity: "critical",
          chainId,
          message: `Status read failed: ${String(err)}`,
        });
      }
    }

    if (this.o.indexerCursor) {
      try {
        const [cursor, head] = await Promise.all([
          this.o.indexerCursor(),
          this.o.client.publicClient.getBlockNumber(),
        ]);
        const lag = cursor === null ? head : head - cursor;
        if (lag > (this.o.maxIndexerLagBlocks ?? 500n)) {
          firing.push({
            key: "indexer.lag",
            severity: "warning",
            chainId,
            message: `Indexer is ${lag} blocks behind`,
            data: { lag: Number(lag) },
          });
        }
      } catch (err) {
        firing.push({
          key: "indexer.unreadable",
          severity: "warning",
          chainId,
          message: `Indexer check failed: ${String(err)}`,
        });
      }
    }

    return this.dispatch(firing, notes);
  }

  private async dispatch(
    firing: Omit<Alert, "at">[],
    notes: Omit<Alert, "at">[],
  ): Promise<Alert[]> {
    const at = this.now().toISOString();
    const out: Alert[] = [];
    const firingKeys = new Set(firing.map((f) => f.key));
    for (const f of firing) {
      if (!this.active.has(f.key)) {
        const alert = { ...f, at };
        this.active.set(f.key, alert);
        out.push(alert);
      }
    }
    for (const [key, prev] of this.active) {
      if (!firingKeys.has(key)) {
        this.active.delete(key);
        out.push({
          key: `${key}.resolved`,
          severity: "info",
          chainId: prev.chainId,
          message: `Resolved: ${prev.message}`,
          at,
        });
      }
    }
    out.push(...notes.map((n) => ({ ...n, at })));
    for (const alert of out) {
      await Promise.allSettled(this.o.sinks.map((s) => s.send(alert)));
    }
    return out;
  }

  private now(): Date {
    return this.o.now ? this.o.now() : new Date();
  }
}
