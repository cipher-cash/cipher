import {
  createPublicClient,
  getAddress,
  http,
  parseEventLogs,
  type Address,
  type Hash,
  type Log,
  type PublicClient,
} from "viem";
import {
  findChain,
  getDeployment,
  resolveRpcUrl,
  type ContractName,
  type DeploymentStatus,
} from "@cipher-protocol/chain-config";
import { CipherError, toCipherError } from "./errors.js";
import {
  assetRegistryAbi,
  compliancePolicyManagerAbi,
  emergencyPauseManagerAbi,
  feeManagerAbi,
  networkRegistryAbi,
  nullifierRegistryAbi,
  privacyPoolCoreAbi,
} from "./generated/abis.js";

export type CipherAddresses = Partial<Record<ContractName, Address>>;

export interface CipherClientOptions {
  chainId: number;
  /** Bring your own viem client (e.g. from wagmi). Otherwise one is created from chain-config. */
  publicClient?: PublicClient;
  rpcUrl?: string;
  /**
   * Explicit contract addresses (local development, e.g. anvil). When omitted, addresses come from the
   * chain-config deployment manifest. No CIPHER deployment exists on public networks yet.
   */
  addresses?: CipherAddresses;
}

export interface ProtocolStatus {
  chainId: number;
  deploymentStatus: DeploymentStatus | "local";
  canonicalChain: boolean;
  depositsPaused: boolean;
  pausedUntil: bigint;
  feeBps: number;
  feeRecipient: Address;
  latestAssociationRoot: bigint;
  associationRootCount: bigint;
  screeningOracle: Address;
}

export interface AssetInfo {
  asset: Address;
  listed: boolean;
  depositsEnabled: boolean;
  decimals: number;
  maxDeposit: bigint;
  poolCap: bigint;
}

export interface PoolState {
  pool: Address;
  asset: Address;
  scope: bigint;
  totalValue: bigint;
  nextLeafIndex: bigint;
  currentRoot: bigint;
  depositNonce: bigint;
}

export type PoolEvent = ReturnType<typeof parsePoolLogs>[number];

export function parsePoolLogs(logs: Log[]) {
  return parseEventLogs({
    abi: privacyPoolCoreAbi,
    logs,
    eventName: ["Deposited", "Withdrawn", "Ragequit"],
  });
}

export interface TransactionResult {
  hash: Hash;
  status: "success" | "reverted";
  blockNumber: bigint;
  gasUsed: bigint;
  confirmations: number;
}

/**
 * Read-only client for a CIPHER deployment on one chain. It never holds keys; write operations are
 * performed by the caller's wallet (e.g. wagmi `writeContract`) using the exported ABIs.
 */
export class CipherClient {
  readonly chainId: number;
  readonly publicClient: PublicClient;
  private readonly addresses: CipherAddresses;
  private readonly deploymentStatus: DeploymentStatus | "local";

  constructor(options: CipherClientOptions) {
    this.chainId = options.chainId;
    const known = findChain(options.chainId);
    if (!known && !options.addresses) {
      throw new CipherError("UNSUPPORTED_CHAIN", `Chain ${options.chainId} is not supported`);
    }
    if (options.addresses) {
      this.addresses = Object.fromEntries(
        Object.entries(options.addresses).map(([k, v]) => [k, getAddress(v as Address)]),
      );
      this.deploymentStatus = "local";
    } else {
      const manifest = getDeployment(options.chainId);
      this.addresses = manifest.contracts;
      this.deploymentStatus = manifest.status;
    }
    this.publicClient =
      options.publicClient ??
      createPublicClient({
        transport: http(options.rpcUrl ?? resolveRpcUrl(options.chainId), { retryCount: 2 }),
      });
  }

  /** Throws NOT_DEPLOYED instead of returning a fabricated address. */
  address(name: ContractName): Address {
    const a = this.addresses[name];
    if (!a) {
      throw new CipherError(
        "NOT_DEPLOYED",
        `${name} is not deployed on chain ${this.chainId} (status: ${this.deploymentStatus})`,
      );
    }
    return a;
  }

  isDeployed(): boolean {
    return Object.keys(this.addresses).length > 0;
  }

  /** Verify the RPC serves the chain this client was configured for. */
  async assertChain(): Promise<void> {
    const actual = await this.call(() => this.publicClient.getChainId());
    if (actual !== this.chainId) {
      throw new CipherError(
        "CHAIN_MISMATCH",
        `RPC serves chain ${actual}, expected ${this.chainId}`,
      );
    }
  }

  async getProtocolStatus(): Promise<ProtocolStatus> {
    const pause = this.address("EmergencyPauseManager");
    const fees = this.address("FeeManager");
    const compliance = this.address("CompliancePolicyManager");
    const network = this.address("NetworkRegistry");
    const results = await this.call(() =>
      this.publicClient.multicall({
        allowFailure: false,
        contracts: [
          { address: pause, abi: emergencyPauseManagerAbi, functionName: "isDepositPaused" },
          { address: pause, abi: emergencyPauseManagerAbi, functionName: "pausedUntil" },
          { address: fees, abi: feeManagerAbi, functionName: "feeBps" },
          { address: fees, abi: feeManagerAbi, functionName: "feeRecipient" },
          {
            address: compliance,
            abi: compliancePolicyManagerAbi,
            functionName: "latestAssociationRoot",
          },
          { address: compliance, abi: compliancePolicyManagerAbi, functionName: "rootCount" },
          { address: compliance, abi: compliancePolicyManagerAbi, functionName: "screeningOracle" },
          { address: network, abi: networkRegistryAbi, functionName: "isCanonicalChain" },
        ],
      }),
    ).catch(async (err: unknown) => {
      // multicall3 may be absent on local chains; fall back to individual reads.
      if (err instanceof CipherError && err.code === "RPC_ERROR")
        return this.readStatusSequential();
      throw err;
    });
    const [paused, pausedUntil, feeBps, feeRecipient, latestRoot, rootCount, oracle, canonical] =
      results;
    return {
      chainId: this.chainId,
      deploymentStatus: this.deploymentStatus,
      canonicalChain: canonical,
      depositsPaused: paused,
      pausedUntil: BigInt(pausedUntil),
      feeBps: Number(feeBps),
      feeRecipient,
      latestAssociationRoot: latestRoot,
      associationRootCount: rootCount,
      screeningOracle: oracle,
    };
  }

  private async readStatusSequential() {
    const r = <T>(address: Address, abi: readonly unknown[], functionName: string) =>
      this.call(
        () =>
          this.publicClient.readContract({
            address,
            abi: abi as never,
            functionName: functionName as never,
          }) as Promise<T>,
      );
    const pause = this.address("EmergencyPauseManager");
    const fees = this.address("FeeManager");
    const compliance = this.address("CompliancePolicyManager");
    return [
      await r<boolean>(pause, emergencyPauseManagerAbi, "isDepositPaused"),
      await r<bigint>(pause, emergencyPauseManagerAbi, "pausedUntil"),
      await r<number>(fees, feeManagerAbi, "feeBps"),
      await r<Address>(fees, feeManagerAbi, "feeRecipient"),
      await r<bigint>(compliance, compliancePolicyManagerAbi, "latestAssociationRoot"),
      await r<bigint>(compliance, compliancePolicyManagerAbi, "rootCount"),
      await r<Address>(compliance, compliancePolicyManagerAbi, "screeningOracle"),
      await r<boolean>(this.address("NetworkRegistry"), networkRegistryAbi, "isCanonicalChain"),
    ] as const;
  }

  async listAssets(): Promise<AssetInfo[]> {
    const registry = this.address("AssetRegistry");
    const count = await this.read(registry, assetRegistryAbi, "assetCount", []);
    const assets: AssetInfo[] = [];
    for (let i = 0n; i < count; i++) {
      const asset = await this.read(registry, assetRegistryAbi, "assetAt", [i]);
      assets.push(await this.getAsset(asset));
    }
    return assets;
  }

  async getAsset(asset: Address): Promise<AssetInfo> {
    const a = await this.read(this.address("AssetRegistry"), assetRegistryAbi, "getAsset", [asset]);
    return { asset: getAddress(asset), ...a };
  }

  async getPoolState(pool: Address = this.address("PrivacyPool.NATIVE")): Promise<PoolState> {
    const [asset, scope, totalValue, nextLeafIndex, currentRoot, depositNonce] = await Promise.all([
      this.read(pool, privacyPoolCoreAbi, "ASSET", []),
      this.read(pool, privacyPoolCoreAbi, "SCOPE", []),
      this.read(pool, privacyPoolCoreAbi, "totalValue", []),
      this.read(pool, privacyPoolCoreAbi, "nextLeafIndex", []),
      this.read(pool, privacyPoolCoreAbi, "currentRoot", []),
      this.read(pool, privacyPoolCoreAbi, "depositNonce", []),
    ]);
    return {
      pool: getAddress(pool),
      asset,
      scope,
      totalValue,
      nextLeafIndex,
      currentRoot,
      depositNonce,
    };
  }

  async isNullifierSpent(nullifierHash: bigint): Promise<boolean> {
    const hex = `0x${nullifierHash.toString(16).padStart(64, "0")}` as const;
    return this.read(this.address("NullifierRegistry"), nullifierRegistryAbi, "isSpent", [hex]);
  }

  async getPoolEvents(
    range: { fromBlock: bigint; toBlock: bigint },
    pool: Address = this.address("PrivacyPool.NATIVE"),
  ): Promise<PoolEvent[]> {
    const logs = await this.call(() =>
      this.publicClient.getLogs({
        address: pool,
        fromBlock: range.fromBlock,
        toBlock: range.toBlock,
      }),
    );
    return parsePoolLogs(logs);
  }

  /** Subscribe to pool events. Returns an unsubscribe function. */
  watchPoolEvents(
    onEvents: (events: PoolEvent[]) => void,
    onError: (err: CipherError) => void,
    pool: Address = this.address("PrivacyPool.NATIVE"),
  ): () => void {
    return this.publicClient.watchContractEvent({
      address: pool,
      abi: privacyPoolCoreAbi,
      onLogs: (logs) => onEvents(parsePoolLogs(logs as Log[])),
      onError: (err) => onError(toCipherError(err)),
    });
  }

  /** Wait for a transaction and report a typed result. Reverts are reported, not thrown. */
  async waitForTransaction(
    hash: Hash,
    opts: { confirmations?: number; timeoutMs?: number } = {},
  ): Promise<TransactionResult> {
    const confirmations =
      opts.confirmations ?? findChain(this.chainId)?.network.finality.uiConfirmations ?? 1;
    try {
      const receipt = await this.publicClient.waitForTransactionReceipt({
        hash,
        confirmations,
        timeout: opts.timeoutMs ?? 120_000,
      });
      return {
        hash,
        status: receipt.status,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed,
        confirmations,
      };
    } catch (err) {
      if ((err as Error)?.name === "WaitForTransactionReceiptTimeoutError") {
        throw new CipherError("TIMEOUT", `Transaction ${hash} not confirmed in time`, err);
      }
      throw toCipherError(err);
    }
  }

  // Results are narrowed by the public method return types above.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private read(
    address: Address,
    abi: readonly unknown[],
    functionName: string,
    args: readonly unknown[],
  ): Promise<any> {
    return this.call(
      () =>
        this.publicClient.readContract({
          address,
          abi: abi as never,
          functionName: functionName as never,
          args: args as never,
        }) as Promise<unknown>,
    );
  }

  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      throw toCipherError(err);
    }
  }
}
