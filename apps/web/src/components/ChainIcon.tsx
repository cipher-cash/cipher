import { cn } from "@/lib/cn";

/**
 * Official chain marks in /public/chains: copied from RainbowKit's bundled chain icons (MIT), and
 * Robinhood from Simple Icons (CC0 data). Unknown networks fall back to a neutral monogram.
 */
const ICONS = new Set([
  "apechain",
  "arbitrum",
  "avalanche",
  "base",
  "berachain",
  "blast",
  "bnb",
  "celo",
  "cronos",
  "ethereum",
  "gnosis",
  "hyperevm",
  "ink",
  "kaia",
  "linea",
  "manta",
  "mantle",
  "monad",
  "optimism",
  "polygon",
  "robinhood",
  "ronin",
  "scroll",
  "unichain",
  "zksync",
  "zora",
]);

export function ChainIcon({
  network,
  name,
  className,
}: {
  network: string;
  name: string;
  className?: string;
}) {
  if (ICONS.has(network)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs; no optimisation needed
      <img
        src={`/chains/${network}.svg`}
        alt=""
        aria-hidden="true"
        width={20}
        height={20}
        className={cn("size-5 shrink-0 rounded-full ring-1 ring-text/20", className)}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full bg-border-strong font-mono text-[8px] font-bold text-text",
        className,
      )}
    >
      {initials}
    </span>
  );
}
