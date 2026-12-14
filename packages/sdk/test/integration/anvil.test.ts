// Integration test against a real local chain with the real deployment script.
// Requires Foundry (anvil + forge). Run: pnpm --filter @cipher-protocol/sdk test:integration
import { createWalletClient, http, parseEther, type Address } from "viem";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ANVIL_ACCOUNT,
  startLocalChain,
  type LocalChain,
} from "../../../../tests/helpers/anvil.js";
import {
  CipherClient,
  CipherError,
  privacyPoolCoreAbi,
  type CipherAddresses,
} from "../../src/index.js";

let chain: LocalChain;
let client: CipherClient;

beforeAll(async () => {
  chain = await startLocalChain(18_545, 31_338);
  client = new CipherClient({
    chainId: chain.chainId,
    rpcUrl: chain.rpcUrl,
    addresses: chain.addresses as CipherAddresses,
  });
}, 120_000);

afterAll(() => chain?.stop());

describe("CipherClient against anvil", () => {
  it("confirms the RPC chain id", async () => {
    await client.assertChain();
    const wrong = new CipherClient({ chainId: 31_339, rpcUrl: chain.rpcUrl, addresses: {} });
    await expect(wrong.assertChain()).rejects.toMatchObject({ code: "CHAIN_MISMATCH" });
  });

  it("reads protocol status", async () => {
    const status = await client.getProtocolStatus();
    expect(status.deploymentStatus).toBe("local");
    expect(status.depositsPaused).toBe(false);
    expect(status.feeBps).toBe(10);
    expect(status.canonicalChain).toBe(true);
    expect(status.associationRootCount).toBe(0n);
  });

  it("lists the native asset with its caps", async () => {
    const assets = await client.listAssets();
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({
      listed: true,
      depositsEnabled: true,
      decimals: 18,
      maxDeposit: parseEther("1"),
    });
  });

  it("tracks a deposit end to end: tx status, pool state and decoded events", async () => {
    const wallet = createWalletClient({ account: ANVIL_ACCOUNT, transport: http(chain.rpcUrl) });
    const pool = client.address("PrivacyPool.NATIVE");
    const hash = await wallet.writeContract({
      chain: null,
      address: pool,
      abi: privacyPoolCoreAbi,
      functionName: "deposit",
      args: [parseEther("0.5"), 12_345n],
      value: parseEther("0.5"),
    });
    const tx = await client.waitForTransaction(hash, { confirmations: 1 });
    expect(tx.status).toBe("success");

    const state = await client.getPoolState();
    expect(state.totalValue).toBe(parseEther("0.5"));
    expect(state.nextLeafIndex).toBe(1n);

    const events = await client.getPoolEvents({ fromBlock: 0n, toBlock: tx.blockNumber });
    expect(events).toHaveLength(1);
    expect(events[0]?.eventName).toBe("Deposited");
    expect((events[0]?.args as { depositor: Address }).depositor).toBe(ANVIL_ACCOUNT);
  });

  it("surfaces contract reverts as typed errors", async () => {
    const wallet = createWalletClient({ account: ANVIL_ACCOUNT, transport: http(chain.rpcUrl) });
    const err = await client.publicClient
      .simulateContract({
        account: wallet.account,
        address: client.address("PrivacyPool.NATIVE"),
        abi: privacyPoolCoreAbi,
        functionName: "deposit",
        args: [parseEther("5"), 1n],
        value: parseEther("5"),
      })
      .catch((e: unknown) => e);
    const { toCipherError } = await import("../../src/index.js");
    const typed = toCipherError(err);
    expect(typed).toBeInstanceOf(CipherError);
    expect(typed.code).toBe("CONTRACT_REVERT");
    expect((typed as { errorName?: string }).errorName).toBe("DepositExceedsMax");
  });
});
