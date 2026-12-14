"use client";

import { isSupportedChainId } from "@cipher-protocol/chain-config";
import { TriangleAlert } from "lucide-react";
import { UserRejectedRequestError } from "viem";
import { useAccount, useSwitchChain } from "wagmi";
import { DEFAULT_CHAIN_ID } from "@/lib/wagmi";
import { buttonClass } from "./Button";

/** Shown when the connected wallet is on a network CIPHER does not support. */
export function NetworkBanner() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();
  if (!isConnected || chainId === undefined || isSupportedChainId(chainId)) return null;

  const rejected =
    error?.cause instanceof UserRejectedRequestError || error?.name === "UserRejectedRequestError";
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-[24px] border border-warning/40 bg-surface p-4 text-sm"
    >
      <TriangleAlert className="size-5 text-warning" aria-hidden="true" />
      <p className="flex-1">
        Your wallet is on chain <span className="font-mono">{chainId}</span>, which CIPHER does not
        support.
        {error && (
          <span className="block text-danger">
            {rejected
              ? "The network switch was rejected in your wallet."
              : "Your wallet could not switch networks."}
          </span>
        )}
      </p>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchChain({ chainId: DEFAULT_CHAIN_ID })}
        className={buttonClass("primary", "h-9")}
      >
        {isPending ? "Switching…" : "Switch to Base Sepolia"}
      </button>
    </div>
  );
}
