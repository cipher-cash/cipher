import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import {
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  rabbyWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { NETWORKS } from "@cipher-protocol/chain-config";
import type { Chain } from "viem";
import * as viemChains from "viem/chains";
import { createConfig, http, type Transport } from "wagmi";

/** Chain objects for every network in chain-config, sourced from viem (testnets first). */
export const SUPPORTED_CHAINS: readonly Chain[] = (() => {
  const byId = new Map<number, Chain>();
  for (const c of Object.values(viemChains) as Chain[]) {
    if (c && typeof c === "object" && "id" in c && !byId.has(c.id)) byId.set(c.id, c);
  }
  const ordered = [
    ...NETWORKS.map((n) => n.testnet.chainId),
    ...NETWORKS.map((n) => n.mainnet.chainId),
  ];
  return ordered.map((id) => {
    const chain = byId.get(id);
    if (!chain) throw new Error(`viem has no chain definition for ${id}`);
    return chain;
  });
})();

export const DEFAULT_CHAIN_ID = 84_532; // Base Sepolia — testnet-first.

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";

// Without a WalletConnect project id only injected (EIP-6963 / browser extension) and Coinbase wallets are
// offered, instead of shipping a broken QR flow. Robinhood Wallet's extension appears via EIP-6963 when present.
const wallets = projectId
  ? [injectedWallet, metaMaskWallet, rabbyWallet, coinbaseWallet, walletConnectWallet]
  : [injectedWallet, rabbyWallet, coinbaseWallet];

const connectors = connectorsForWallets([{ groupName: "Wallets", wallets }], {
  appName: "CIPHER Protocol",
  projectId: projectId || "unset",
});

export const walletConnectEnabled = projectId.length > 0;

export const wagmiConfig = createConfig({
  chains: SUPPORTED_CHAINS as [Chain, ...Chain[]],
  connectors,
  ssr: true,
  transports: Object.fromEntries(SUPPORTED_CHAINS.map((c) => [c.id, http()])) as Record<
    number,
    Transport
  >,
});
