// Compiles every circuit into circuits/build (r1cs, wasm, sym). Requires circom 2.2.x on PATH or in
// ~/.circom/bin. Usage: node circuits/scripts/compile.mjs
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const local = join(
  homedir(),
  ".circom",
  "bin",
  process.platform === "win32" ? "circom.exe" : "circom",
);
const circom = existsSync(local) ? local : "circom";
mkdirSync(join(root, "circuits", "build"), { recursive: true });

for (const name of ["withdraw", "commitment"]) {
  const r = spawnSync(
    circom,
    [
      `circuits/src/${name}.circom`,
      "--r1cs",
      "--wasm",
      "--sym",
      "-l",
      "node_modules",
      "-o",
      "circuits/build",
    ],
    { cwd: root, stdio: "inherit" },
  );
  if (r.status !== 0) {
    console.error(`circom failed for ${name}`);
    process.exit(r.status ?? 1);
  }
}
