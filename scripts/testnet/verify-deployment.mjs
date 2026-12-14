// Read-only post-deployment checks against a live chain (docs/DEPLOYMENT.md "Post-deploy checklist").
// Usage: node scripts/testnet/verify-deployment.mjs <chainId> <rpcUrl>
// Reads deployments/output/<chainId>.json and role addresses from .env.testnet. Sends no transactions.
import { readFileSync } from "node:fs";
import { createPublicClient, http, keccak256, toHex, parseAbi, getAddress } from "viem";

const [chainIdArg, rpcUrl] = process.argv.slice(2);
if (!chainIdArg || !rpcUrl) {
  console.error("usage: node scripts/testnet/verify-deployment.mjs <chainId> <rpcUrl>");
  process.exit(2);
}
const out = JSON.parse(readFileSync(`deployments/output/${chainIdArg}.json`, "utf8"));
const env = Object.fromEntries(
  readFileSync(".env.testnet", "utf8")
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z_]+)=(0x[0-9a-fA-F]{40})$/))
    .filter(Boolean)
    .map((m) => [m[1], getAddress(m[2])]),
);

const client = createPublicClient({ transport: http(rpcUrl) });
const acmAbi = parseAbi([
  "function hasRole(bytes32 role, address account) view returns (bool)",
  "function defaultAdmin() view returns (address)",
  "function pendingDefaultAdmin() view returns (address newAdmin, uint48 schedule)",
  "function defaultAdminDelay() view returns (uint48)",
]);
const role = (n) => keccak256(toHex(`cipher.role.${n}`));
const DEFAULT_ADMIN = `0x${"0".repeat(64)}`;

let failures = 0;
const check = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

check((await client.getChainId()) === Number(chainIdArg), "RPC chain id matches", chainIdArg);

for (const [name, address] of Object.entries(out)) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(String(address))) continue;
  const code = await client.getCode({ address });
  check(!!code && code !== "0x", `code at ${name}`, address);
}

const acm = out.AccessControlManager;
const has = (r, a) =>
  client.readContract({ address: acm, abi: acmAbi, functionName: "hasRole", args: [r, a] });

const deployerRoles = [
  "REGISTRY_ADMIN",
  "ASSET_MANAGER",
  "VERIFIER_ADMIN",
  "FEE_MANAGER",
  "COMPLIANCE_ADMIN",
  "ASP",
  "GUARDIAN",
  "POOL",
];
for (const r of deployerRoles)
  check(!(await has(role(r), env.DEPLOYER)), `deployer does not hold ${r}`);
check(await has(role("GUARDIAN"), env.GUARDIAN), "guardian holds GUARDIAN");
check(await has(role("ASP"), env.ASP), "ASP holds ASP");
for (const r of [
  "REGISTRY_ADMIN",
  "ASSET_MANAGER",
  "VERIFIER_ADMIN",
  "FEE_MANAGER",
  "COMPLIANCE_ADMIN",
]) {
  check(await has(role(r), env.FINAL_ADMIN), `final admin holds ${r}`);
}
check(await has(role("POOL"), out["PrivacyPool.NATIVE"]), "native pool holds POOL");

const admin = await client.readContract({
  address: acm,
  abi: acmAbi,
  functionName: "defaultAdmin",
});
const [pending, schedule] = await client.readContract({
  address: acm,
  abi: acmAbi,
  functionName: "pendingDefaultAdmin",
});
const delay = await client.readContract({
  address: acm,
  abi: acmAbi,
  functionName: "defaultAdminDelay",
});
if (getAddress(admin) === env.FINAL_ADMIN) {
  check(true, "default admin is FINAL_ADMIN (transfer accepted)");
} else {
  check(
    getAddress(admin) === env.DEPLOYER,
    "default admin is still the deployer until acceptance",
    admin,
  );
  check(getAddress(pending) === env.FINAL_ADMIN, "pending default admin is FINAL_ADMIN", pending);
  console.log(
    `      acceptable after ${new Date(Number(schedule) * 1000).toISOString()} (delay ${delay}s)`,
  );
}
check(
  !(await has(DEFAULT_ADMIN, env.GUARDIAN)) && !(await has(DEFAULT_ADMIN, env.ASP)),
  "guardian/ASP are not admins",
);

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
