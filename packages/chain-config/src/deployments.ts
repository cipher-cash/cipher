import { getAddress, isAddress } from "viem";
import type { ContractName, DeploymentManifest, DeploymentStatus } from "./types.js";
import { isSupportedChainId } from "./registry.js";
import { GENERATED_DEPLOYMENTS } from "./deployments.generated.js";

const STATUSES: readonly DeploymentStatus[] = [
  "not-deployed",
  "testnet-deployed",
  "mainnet-candidate",
  "mainnet-deployed",
  "paused",
  "deprecated",
];

const CONTRACT_NAMES: readonly ContractName[] = [
  "ProtocolRegistry",
  "AssetRegistry",
  "NetworkRegistry",
  "AccessControlManager",
  "VerifierRegistry",
  "NullifierRegistry",
  "FeeManager",
  "EmergencyPauseManager",
  "CompliancePolicyManager",
  "WithdrawVerifier",
  "CommitmentVerifier",
  "PrivacyPool.NATIVE",
];

/**
 * Deployment manifests are generated from Foundry broadcast output (deployments/<network>/<chainId>.json) by
 * scripts/testnet/make-manifest.mjs into deployments.generated.ts. Never add addresses by hand.
 */
const DEPLOYMENTS = new Map<number, DeploymentManifest>();

export function getDeployment(chainId: number): DeploymentManifest {
  return DEPLOYMENTS.get(chainId) ?? { chainId, status: "not-deployed", contracts: {} };
}

/** Every registered manifest, ordered by chain id. */
export function listDeployments(): DeploymentManifest[] {
  return [...DEPLOYMENTS.values()].sort((a, b) => a.chainId - b.chainId);
}

export function registerDeployment(manifest: DeploymentManifest): void {
  DEPLOYMENTS.set(manifest.chainId, parseDeploymentManifest(manifest));
}

/** Validate untrusted JSON (e.g. a manifest file) and return a normalized manifest. */
export function parseDeploymentManifest(input: unknown): DeploymentManifest {
  if (typeof input !== "object" || input === null) throw new Error("Manifest must be an object");
  const raw = input as Record<string, unknown>;

  const chainId = raw["chainId"];
  if (
    typeof chainId !== "number" ||
    !Number.isSafeInteger(chainId) ||
    !isSupportedChainId(chainId)
  ) {
    throw new Error(`Manifest chainId ${String(chainId)} is not a supported chain`);
  }

  const status = raw["status"];
  if (typeof status !== "string" || !STATUSES.includes(status as DeploymentStatus)) {
    throw new Error(`Manifest status ${String(status)} is invalid`);
  }

  const contractsRaw = raw["contracts"] ?? {};
  if (typeof contractsRaw !== "object" || contractsRaw === null) {
    throw new Error("Manifest contracts must be an object");
  }
  const contracts: DeploymentManifest["contracts"] = {};
  for (const [name, value] of Object.entries(contractsRaw)) {
    if (!CONTRACT_NAMES.includes(name as ContractName)) throw new Error(`Unknown contract ${name}`);
    if (typeof value !== "string" || !isAddress(value, { strict: false })) {
      throw new Error(`Contract ${name} has an invalid address`);
    }
    if (/^0x0{40}$/i.test(value)) throw new Error(`Contract ${name} has the zero address`);
    contracts[name as ContractName] = getAddress(value);
  }

  if (status !== "not-deployed" && Object.keys(contracts).length === 0) {
    throw new Error(`Manifest with status ${status} must list contract addresses`);
  }

  const manifest: DeploymentManifest = { chainId, status: status as DeploymentStatus, contracts };
  const block = raw["deployedAtBlock"];
  if (block !== undefined) {
    if (typeof block !== "number" || !Number.isSafeInteger(block) || block < 0) {
      throw new Error("deployedAtBlock must be a non-negative integer");
    }
    manifest.deployedAtBlock = block;
  }
  const commit = raw["sourceCommit"];
  if (commit !== undefined) {
    if (typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) {
      throw new Error("sourceCommit must be a full 40-char git SHA");
    }
    manifest.sourceCommit = commit;
  }
  return manifest;
}

for (const m of GENERATED_DEPLOYMENTS) registerDeployment(m);
