import type { Address } from "viem";

/** Stable, human-readable identifier for a network family (mainnet + its testnet). */
export type NetworkKey =
  | "ethereum"
  | "bnb"
  | "polygon"
  | "arbitrum"
  | "optimism"
  | "base"
  | "avalanche"
  | "robinhood"
  | "linea"
  | "scroll"
  | "zksync"
  | "mantle"
  | "unichain"
  | "ink"
  | "zora"
  | "blast"
  | "celo"
  | "manta"
  | "apechain"
  | "gnosis"
  | "berachain"
  | "monad"
  | "hyperevm"
  | "kaia"
  | "ronin"
  | "cronos";

export type Environment = "mainnet" | "testnet";

/**
 * How confident we are that a feature is available on a chain.
 *
 * - `documented`: the chain's own documentation states support. NOT verified by CIPHER.
 * - `unverified`: support is unclear, partial, or recently changed. Must be probed before use.
 * - `unsupported`: the chain documents that the feature is absent.
 *
 * Only an on-chain probe (see `probe.ts`) or a testnet deployment upgrades knowledge; the
 * `verifiedOnChain` flag on {@link FeatureCompatibility} records that separately.
 */
export type SupportLevel = "documented" | "unverified" | "unsupported";

export type ExecutionEnvironment =
  /** Same opcode semantics as Ethereum L1 for the features we use. */
  | "evm-equivalent"
  /** EVM bytecode runs, but with documented deviations (opcodes, precompiles, limits). */
  | "evm-compatible"
  /** Non-EVM VM that compiles Solidity through a separate toolchain (e.g. zksolc / EraVM). */
  | "custom-vm";

export type FeeModel = "eip1559" | "eip1559-l1-data-fee" | "zksync";

export type DeploymentStatus =
  | "not-deployed"
  | "testnet-deployed"
  | "mainnet-candidate"
  | "mainnet-deployed"
  | "paused"
  | "deprecated";

export interface FeatureCompatibility {
  execution: ExecutionEnvironment;
  /** ecAdd (0x06), ecMul (0x07), ecPairing (0x08) on alt_bn128 — required by Groth16 verifiers. */
  bn254Precompiles: SupportLevel;
  /** EIP-3855 PUSH0. Determines whether `evm_version >= shanghai` bytecode can be deployed. */
  push0: SupportLevel;
  /** EIP-1153 TSTORE/TLOAD. Used by OpenZeppelin ReentrancyGuardTransient. */
  transientStorage: SupportLevel;
  /** Requires a non-solc toolchain (zksolc) for deployment. */
  requiresCustomCompiler: boolean;
  /** CREATE2 addresses follow the Ethereum formula. If false, never assume address parity. */
  standardCreate2: boolean;
  /** Set to true only after a CIPHER-run probe or deployment confirmed the flags above. */
  verifiedOnChain: boolean;
  notes: readonly string[];
}

export interface FinalityPolicy {
  /** Block tag the indexer should treat as irreversible. */
  indexerBlockTag: "finalized" | "safe";
  /** Fallback reorg depth if the RPC does not support the block tag. Policy value, not a chain fact. */
  fallbackConfirmations: number;
  /** Confirmations before the UI shows a transaction as "confirmed" (soft). Policy value. */
  uiConfirmations: number;
}

export interface GasPolicy {
  feeModel: FeeModel;
  /** Multiplier applied to estimated gas, in basis points (10_000 = 1x). Policy value. */
  gasLimitBufferBps: number;
}

export interface ChainEndpoint {
  chainId: number;
  name: string;
  environment: Environment;
  /** Public default RPC (from viem/chains). Override per deployment via environment variables. */
  defaultRpcUrl: string;
  explorerUrl: string | undefined;
  nativeCurrency: { name: string; symbol: string; decimals: number };
}

/** Names of the contracts that make up a CIPHER deployment. */
export type ContractName =
  | "ProtocolRegistry"
  | "AssetRegistry"
  | "NetworkRegistry"
  | "AccessControlManager"
  | "VerifierRegistry"
  | "NullifierRegistry"
  | "FeeManager"
  | "EmergencyPauseManager"
  | "CompliancePolicyManager"
  | "WithdrawVerifier"
  | "CommitmentVerifier"
  | "PrivacyPool.NATIVE";

export interface DeploymentManifest {
  chainId: number;
  status: DeploymentStatus;
  /** Only addresses produced by an actual broadcast belong here. Never fill by hand. */
  contracts: Partial<Record<ContractName, Address>>;
  deployedAtBlock?: number;
  /** Git commit the deployment was built from. */
  sourceCommit?: string;
}

export interface NetworkConfig {
  key: NetworkKey;
  displayName: string;
  mainnet: ChainEndpoint;
  testnet: ChainEndpoint;
  features: FeatureCompatibility;
  finality: FinalityPolicy;
  gas: GasPolicy;
  /** Order in which networks should be brought to testnet (lower first). */
  rolloutPriority: number;
}
