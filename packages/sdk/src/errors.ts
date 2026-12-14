import {
  BaseError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  type Abi,
  type Hex,
} from "viem";
import * as abis from "./generated/abis.js";

/** Base class for every error thrown by the SDK. `code` is stable and safe to switch on. */
export class CipherError extends Error {
  override readonly name: string = "CipherError";
  constructor(
    readonly code: CipherErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export type CipherErrorCode =
  | "UNSUPPORTED_CHAIN"
  | "NOT_DEPLOYED"
  | "CHAIN_MISMATCH"
  | "CONTRACT_REVERT"
  | "TRANSACTION_REVERTED"
  | "USER_REJECTED"
  | "RPC_ERROR"
  | "TIMEOUT";

/** A contract call reverted with a known custom error (e.g. `DepositExceedsMax`). */
export class ContractRevertError extends CipherError {
  override readonly name = "ContractRevertError";
  constructor(
    readonly errorName: string,
    readonly args: readonly unknown[],
  ) {
    super("CONTRACT_REVERT", `Contract reverted: ${errorName}`, { errorName, args });
  }
}

const ALL_ERRORS = Object.values(abis)
  .flat()
  .filter((item) => (item as { type: string }).type === "error") as Abi;

/** Decode raw revert data against every CIPHER contract error. Returns undefined if unknown. */
export function decodeCipherRevert(data: Hex): ContractRevertError | undefined {
  try {
    const decoded = decodeErrorResult({ abi: ALL_ERRORS, data });
    return new ContractRevertError(decoded.errorName, decoded.args ?? []);
  } catch {
    return undefined;
  }
}

/** Normalize anything thrown by viem / wallets into a CipherError. */
export function toCipherError(err: unknown): CipherError {
  if (err instanceof CipherError) return err;
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      if (revert.data?.errorName) {
        return new ContractRevertError(revert.data.errorName, revert.data.args ?? []);
      }
      const raw = (revert as { raw?: Hex }).raw;
      const decoded = raw ? decodeCipherRevert(raw) : undefined;
      if (decoded) return decoded;
    }
    const rejected = err.walk((e) => (e as { code?: number }).code === 4001);
    if (rejected)
      return new CipherError("USER_REJECTED", "The request was rejected in the wallet", err);
    return new CipherError("RPC_ERROR", err.shortMessage, err);
  }
  return new CipherError("RPC_ERROR", err instanceof Error ? err.message : String(err), err);
}
