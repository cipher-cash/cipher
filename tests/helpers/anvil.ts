// Shared integration-test helper: starts a throwaway anvil node and deploys the real CIPHER stack with
// scripts/foundry/Deploy.s.sol. Uses anvil's unlocked default account; no private key is handled.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getAddress, type Address } from "viem";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const ANVIL_ACCOUNT: Address = getAddress("0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266");

function foundryBin(name: string): string {
  const local = join(
    homedir(),
    ".foundry",
    "bin",
    process.platform === "win32" ? `${name}.exe` : name,
  );
  const which = spawnSync(process.platform === "win32" ? "where" : "which", [name]);
  return which.status === 0 ? name : local;
}

export interface LocalChain {
  rpcUrl: string;
  chainId: number;
  addresses: Record<string, Address>;
  stop(): void;
}

export async function startLocalChain(port: number, chainId: number): Promise<LocalChain> {
  const anvil: ChildProcess = spawn(
    foundryBin("anvil"),
    ["--port", String(port), "--chain-id", String(chainId), "--silent"],
    {
      stdio: "ignore",
    },
  );
  const rpcUrl = `http://127.0.0.1:${port}`;
  await waitForRpc(rpcUrl);

  const env = {
    ...process.env,
    FINAL_ADMIN: ANVIL_ACCOUNT,
    FEE_RECIPIENT: ANVIL_ACCOUNT,
    GUARDIAN: ANVIL_ACCOUNT,
    ASP: ANVIL_ACCOUNT,
    FEE_BPS: "10",
  };
  const result = spawnSync(
    foundryBin("forge"),
    [
      "script",
      "scripts/foundry/Deploy.s.sol",
      "--rpc-url",
      rpcUrl,
      "--broadcast",
      "--unlocked",
      "--sender",
      ANVIL_ACCOUNT,
    ],
    { cwd: REPO_ROOT, env, encoding: "utf8" },
  );
  if (result.status !== 0) {
    anvil.kill();
    throw new Error(`forge script failed:\n${result.stdout}\n${result.stderr}`);
  }
  const output = JSON.parse(
    readFileSync(join(REPO_ROOT, "deployments", "output", `${chainId}.json`), "utf8"),
  );
  const addresses = Object.fromEntries(
    Object.entries(output).filter(
      ([, v]) => typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v as string),
    ),
  ) as Record<string, Address>;
  return { rpcUrl, chainId, addresses, stop: () => anvil.kill() };
}

async function waitForRpc(url: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      });
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`anvil did not start at ${url}`);
}
