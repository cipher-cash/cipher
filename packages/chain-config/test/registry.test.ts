import { describe, expect, it } from "vitest";
import * as viemChains from "viem/chains";
import {
  NETWORKS,
  UnsupportedChainError,
  explorerTxUrl,
  getChain,
  getDeployment,
  listDeployments,
  isSupportedChainId,
  listChainIds,
  parseDeploymentManifest,
  resolveRpcUrl,
} from "../src/index.js";

const REQUIRED_KEYS = [
  "ethereum",
  "bnb",
  "polygon",
  "arbitrum",
  "optimism",
  "base",
  "avalanche",
  "robinhood",
  "linea",
  "scroll",
  "zksync",
  "mantle",
  "unichain",
  "ink",
  "zora",
  "blast",
  "celo",
  "manta",
  "apechain",
  "gnosis",
  "berachain",
  "monad",
  "hyperevm",
  "kaia",
  "ronin",
  "cronos",
];

// viem marks HyperEVM mainnet (chain 999) as `testnet: true`; the registry classifies it as mainnet.
const VIEM_TESTNET_FLAG_EXCEPTIONS = new Set([999]);

describe("network registry", () => {
  it("covers exactly the 26 target networks", () => {
    expect(NETWORKS.map((n) => n.key).sort()).toEqual([...REQUIRED_KEYS].sort());
  });

  it("has unique chain ids across mainnets and testnets", () => {
    const ids = listChainIds();
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
  });

  it("splits environments correctly", () => {
    for (const n of NETWORKS) {
      expect(n.mainnet.environment).toBe("mainnet");
      expect(n.testnet.environment).toBe("testnet");
    }
    expect(listChainIds("mainnet")).toHaveLength(26);
    expect(listChainIds("testnet")).toHaveLength(26);
  });

  it("derives chain identity from viem/chains rather than hand-typed values", () => {
    const viemById = new Map<number, viemChains.Chain>();
    for (const c of Object.values(viemChains) as viemChains.Chain[]) {
      if (c && typeof c === "object" && "id" in c) viemById.set(c.id, c);
    }
    for (const n of NETWORKS) {
      for (const e of [n.mainnet, n.testnet]) {
        const v = viemById.get(e.chainId);
        expect(v, `viem chain ${e.chainId}`).toBeDefined();
        expect(e.nativeCurrency.decimals).toBe(18);
        expect(e.defaultRpcUrl.startsWith("https://")).toBe(true);
        if (!VIEM_TESTNET_FLAG_EXCEPTIONS.has(e.chainId)) {
          expect(Boolean(v?.testnet)).toBe(e.environment === "testnet");
        }
      }
    }
  });

  it("never claims on-chain verification before probes have run", () => {
    for (const n of NETWORKS) expect(n.features.verifiedOnChain).toBe(false);
  });

  it("flags zkSync Era as a custom VM with non-standard CREATE2", () => {
    const zk = NETWORKS.find((n) => n.key === "zksync")!;
    expect(zk.features.execution).toBe("custom-vm");
    expect(zk.features.requiresCustomCompiler).toBe(true);
    expect(zk.features.standardCreate2).toBe(false);
  });

  it("uses sane policy values", () => {
    for (const n of NETWORKS) {
      expect(n.gas.gasLimitBufferBps).toBeGreaterThanOrEqual(10_000);
      expect(n.gas.gasLimitBufferBps).toBeLessThanOrEqual(20_000);
      expect(n.finality.fallbackConfirmations).toBeGreaterThanOrEqual(1);
      expect(n.finality.uiConfirmations).toBeLessThanOrEqual(n.finality.fallbackConfirmations);
    }
  });
});

describe("chain lookup", () => {
  it("resolves known chains and rejects unknown ones", () => {
    expect(getChain(8453).network.key).toBe("base");
    expect(getChain(84532).endpoint.environment).toBe("testnet");
    expect(isSupportedChainId(123_456_789)).toBe(false);
    expect(() => getChain(123_456_789)).toThrow(UnsupportedChainError);
  });

  it("builds explorer links", () => {
    expect(explorerTxUrl(1, "0xabc")).toBe("https://etherscan.io/tx/0xabc");
  });
});

describe("resolveRpcUrl", () => {
  it("falls back to the viem default", () => {
    expect(resolveRpcUrl(10)).toBe(getChain(10).endpoint.defaultRpcUrl);
  });

  it("applies per-chain-id overrides", () => {
    expect(resolveRpcUrl(10, { CIPHER_RPC_10: "https://rpc.example.org/op" })).toBe(
      "https://rpc.example.org/op",
    );
    // Testnet override must not leak into mainnet.
    expect(resolveRpcUrl(10, { CIPHER_RPC_11155420: "https://x.example" })).not.toBe(
      "https://x.example",
    );
  });

  it("rejects insecure or malformed overrides", () => {
    expect(() => resolveRpcUrl(1, { CIPHER_RPC_1: "http://rpc.example.org" })).toThrow(/https/);
    expect(() => resolveRpcUrl(1, { CIPHER_RPC_1: "not a url" })).toThrow(/valid URL/);
    expect(resolveRpcUrl(1, { CIPHER_RPC_1: "http://localhost:8545" })).toBe(
      "http://localhost:8545",
    );
  });
});

describe("deployment manifests", () => {
  it("reports exactly the seven deployed testnets, each with all twelve contracts", () => {
    const live = new Set([11155111, 84532, 11155420, 421614, 1301, 763373, 999999999]);
    for (const id of listChainIds()) {
      const d = getDeployment(id);
      if (!live.has(id)) {
        expect(d).toEqual({ chainId: id, status: "not-deployed", contracts: {} });
        continue;
      }
      expect(d.status).toBe("testnet-deployed");
      expect(Object.keys(d.contracts)).toHaveLength(12);
    }
    expect(listDeployments().map((d) => d.chainId)).toEqual([...live].sort((a, b) => a - b));
  });

  it("accepts and checksums a valid manifest", () => {
    const m = parseDeploymentManifest({
      chainId: 84532,
      status: "testnet-deployed",
      contracts: { ProtocolRegistry: "0x52908400098527886e0f7030069857d2e4169ee7" },
      deployedAtBlock: 100,
      sourceCommit: "a".repeat(40),
    });
    expect(m.contracts.ProtocolRegistry).toBe("0x52908400098527886E0F7030069857D2E4169EE7");
  });

  it.each([
    [null, /object/],
    [{ chainId: 12345678, status: "not-deployed" }, /supported/],
    [{ chainId: 1, status: "live" }, /status/],
    [{ chainId: 1, status: "mainnet-deployed", contracts: {} }, /must list/],
    [
      {
        chainId: 1,
        status: "testnet-deployed",
        contracts: { Mixer: "0x52908400098527886e0f7030069857d2e4169ee7" },
      },
      /Unknown/,
    ],
    [
      { chainId: 1, status: "testnet-deployed", contracts: { FeeManager: "0x123" } },
      /invalid address/,
    ],
    [
      { chainId: 1, status: "testnet-deployed", contracts: { FeeManager: `0x${"0".repeat(40)}` } },
      /zero/,
    ],
    [{ chainId: 1, status: "not-deployed", sourceCommit: "abc" }, /SHA/],
  ])("rejects invalid manifest %#", (input, error) => {
    expect(() => parseDeploymentManifest(input)).toThrow(error);
  });
});
