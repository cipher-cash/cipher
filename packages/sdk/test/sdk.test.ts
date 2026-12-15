import { encodeErrorResult } from "viem";
import { describe, expect, it } from "vitest";
import {
  CipherClient,
  CipherError,
  ContractRevertError,
  assetRegistryAbi,
  decodeCipherRevert,
  privacyPoolCoreAbi,
} from "../src/index.js";

describe("CipherClient construction", () => {
  it("rejects unsupported chains", () => {
    expect(() => new CipherClient({ chainId: 999_999 })).toThrow(CipherError);
  });

  it("never fabricates addresses for undeployed chains", () => {
    const client = new CipherClient({ chainId: 80_002, rpcUrl: "http://127.0.0.1:1" });
    expect(client.isDeployed()).toBe(false);
    try {
      client.address("PrivacyPool.NATIVE");
      expect.unreachable();
    } catch (err) {
      expect((err as CipherError).code).toBe("NOT_DEPLOYED");
    }
  });
});

describe("error decoding", () => {
  it("decodes custom errors from any CIPHER contract", () => {
    const data = encodeErrorResult({
      abi: assetRegistryAbi,
      errorName: "DepositExceedsMax",
      args: [5n, 1n],
    });
    const err = decodeCipherRevert(data);
    expect(err).toBeInstanceOf(ContractRevertError);
    expect(err?.errorName).toBe("DepositExceedsMax");
    expect(err?.args).toEqual([5n, 1n]);
  });

  it("decodes pool errors without arguments", () => {
    const data = encodeErrorResult({ abi: privacyPoolCoreAbi, errorName: "ContextMismatch" });
    expect(decodeCipherRevert(data)?.errorName).toBe("ContextMismatch");
  });

  it("returns undefined for unknown data", () => {
    expect(decodeCipherRevert("0xdeadbeef")).toBeUndefined();
  });
});

describe("admin surface (ABI review guard)", async () => {
  const abis = await import("../src/generated/abis.js");
  const writes = (abi: readonly { type: string; name?: string; stateMutability?: string }[]) =>
    abi
      .filter(
        (x) =>
          x.type === "function" &&
          (x.stateMutability === "nonpayable" || x.stateMutability === "payable"),
      )
      .map((x) => x.name)
      .sort();

  it("the pool exposes exactly deposit, ragequit and withdraw as state-changing functions", () => {
    expect(writes(abis.privacyPoolCoreAbi)).toEqual(["deposit", "ragequit", "withdraw"]);
  });

  it("no CIPHER contract exposes a sweep, rescue, seize or arbitrary-transfer function", () => {
    for (const abi of Object.values(abis)) {
      for (const name of writes(abi as never)) {
        // Two-step transfer of the *admin role* (OpenZeppelin AccessControlDefaultAdminRules), not of funds.
        if (
          [
            "beginDefaultAdminTransfer",
            "acceptDefaultAdminTransfer",
            "cancelDefaultAdminTransfer",
          ].includes(name!)
        )
          continue;
        expect(name).not.toMatch(
          /sweep|rescue|seize|confiscate|emergencyWithdraw|recover|transfer/i,
        );
      }
    }
  });
});
