// Cross-platform runner for the ZK end-to-end Foundry suite (FFI enabled only in this profile).
// Usage: node scripts/forge-zk.mjs [extra forge test args]
import { spawnSync } from "node:child_process";

const r = spawnSync("forge", ["test", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, FOUNDRY_PROFILE: "zk" },
  shell: process.platform === "win32",
});
process.exit(r.status ?? 1);
