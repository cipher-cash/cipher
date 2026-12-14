import { NETWORKS } from "@cipher-protocol/chain-config";
import { ChainIcon } from "@/components/ChainIcon";

/** Scrolling strip of the twelve target networks (static and wrapped under reduced motion). */
export function ChainStrip() {
  const nets = [...NETWORKS].sort((a, b) => a.rolloutPriority - b.rolloutPriority);
  const item = (n: (typeof nets)[number], dup: boolean) => (
    <li
      key={`${n.key}${dup ? "-dup" : ""}`}
      aria-hidden={dup || undefined}
      className="flex shrink-0 items-center gap-2.5 font-mono text-sm tracking-wide text-muted"
    >
      <ChainIcon network={n.key} name={n.displayName} className="size-6" />
      {n.displayName}
    </li>
  );
  return (
    <div className="border-y border-border bg-surface/40 py-5">
      <p className="mb-4 text-center font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
        Built for {nets.length} EVM networks · one independent deployment each
      </p>
      <div className="chain-marquee overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        <ul className="chain-track flex w-max items-center gap-12 pr-12">
          {nets.map((n) => item(n, false))}
          {nets.map((n) => item(n, true))}
        </ul>
      </div>
    </div>
  );
}
