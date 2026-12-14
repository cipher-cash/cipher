// Monitoring entrypoint: one process per chain. Configuration from the environment only.
import { z } from "zod";
import { CipherClient } from "@cipher-protocol/sdk";
import { resolveRpcUrl } from "@cipher-protocol/chain-config";
import { ConsoleSink, Monitor, WebhookSink, type AlertSink } from "./monitor.js";

const env = z
  .object({
    CHAIN_ID: z.coerce.number().int().positive(),
    ALERT_WEBHOOK_URL: z.string().url().optional(),
    INTERVAL_MS: z.coerce.number().int().min(5_000).default(60_000),
    MAX_BLOCK_AGE_SEC: z.coerce.number().int().positive().default(300),
  })
  .parse(process.env);

const sinks: AlertSink[] = [new ConsoleSink()];
if (env.ALERT_WEBHOOK_URL) sinks.push(new WebhookSink(env.ALERT_WEBHOOK_URL));

const monitor = new Monitor({
  client: new CipherClient({
    chainId: env.CHAIN_ID,
    rpcUrl: resolveRpcUrl(env.CHAIN_ID, process.env),
  }),
  sinks,
  maxBlockAgeSec: env.MAX_BLOCK_AGE_SEC,
});

const controller = new AbortController();
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => controller.abort());
while (!controller.signal.aborted) {
  await monitor.tick();
  await new Promise((r) => setTimeout(r, env.INTERVAL_MS));
}
