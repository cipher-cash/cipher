import { cn } from "@/lib/cn";

/**
 * Official chain marks, copied from RainbowKit's bundled chain icons (MIT) into /public/chains.
 * Networks without a bundled mark get a neutral monogram instead of a redrawn brand logo.
 */
const ICONS = new Set([
  "ethereum",
  "base",
  "arbitrum",
  "optimism",
  "polygon",
  "bnb",
  "avalanche",
  "linea",
  "scroll",
  "mantle",
  "zksync",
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
