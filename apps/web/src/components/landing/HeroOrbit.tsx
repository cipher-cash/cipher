import { NETWORKS, VERIFIER_PROBES } from "@cipher-protocol/chain-config";
import { Check, Fingerprint, Lock, ShieldCheck, X } from "lucide-react";
import type { CSSProperties } from "react";
import { ChainIcon } from "@/components/ChainIcon";
import { LogoMark } from "@/components/Logo";

const SEPOLIA = 11155111;

type Net = (typeof NETWORKS)[number];

/** One rotating ring of chain marks; each mark counter-rotates so it stays upright. */
function Ring({
  nets,
  radius,
  duration,
  reverse,
}: {
  nets: readonly Net[];
  radius: number; // % of the orbit width (container query units)
  duration: number;
  reverse?: boolean;
}) {
  return (
    <div
      className="orbit-spin absolute inset-0"
      style={
        {
          "--spin-duration": `${duration}s`,
          animationDirection: reverse ? "reverse" : "normal",
        } as CSSProperties
      }
    >
      {nets.map((n, i) => {
        const angle = (360 / nets.length) * i;
        return (
          <div
            key={n.key}
            className="absolute top-1/2 left-1/2"
            style={{
              transform: `rotate(${angle}deg) translateX(${radius}cqw) rotate(${-angle}deg)`,
            }}
          >
            <div className="-translate-x-1/2 -translate-y-1/2">
              <div
                className="orbit-spin"
                style={
                  {
                    "--spin-duration": `${duration}s`,
                    animationDirection: reverse ? "normal" : "reverse",
                  } as CSSProperties
                }
                title={n.displayName}
              >
                <span className="flex size-[7.5cqw] max-h-11 min-h-7 max-w-11 min-w-7 items-center justify-center rounded-full border border-border bg-surface/90 shadow-[0_6px_20px_-8px_rgb(0_0_0/0.6)] backdrop-blur">
                  <ChainIcon network={n.key} name={n.displayName} className="size-[62%]" />
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FloatCard({
  className,
  delay,
  children,
}: {
  className: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`float-card glass absolute z-10 rounded-md px-4 py-3 font-mono text-[11px] ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </div>
  );
}

/**
 * Hero visual: the Keyhole mark at the centre of two slowly rotating rings carrying every target
 * network, with floating cards whose figures come from recorded probe evidence and the Sepolia
 * deployment parameters. Decorative motion stops under prefers-reduced-motion.
 */
export function HeroOrbit() {
  const nets = [...NETWORKS].sort((a, b) => a.rolloutPriority - b.rolloutPriority);
  const inner = nets.slice(0, 10);
  const outer = nets.slice(10);
  const mainnet = VERIFIER_PROBES.mainnet.reports;
  const verified = mainnet.filter((r) => r.outcome === "verified").length;
  const sepoliaGas = VERIFIER_PROBES.testnet.reports.find(
    (r) => r.chainId === SEPOLIA,
  )?.estimatedGas;

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[620px] [container-type:inline-size]"
      aria-label={`CIPHER targets ${nets.length} EVM networks`}
      role="img"
    >
      {/* glow + rings */}
      <div
        className="absolute inset-[22%] rounded-full bg-accent/15 blur-[60px]"
        aria-hidden="true"
      />
      <div className="absolute inset-[17%] rounded-full border border-border" aria-hidden="true" />
      <div
        className="absolute inset-[17%] rounded-full border border-dashed border-accent/20"
        aria-hidden="true"
      />
      <div
        className="absolute inset-[6%] rounded-full border border-border/70"
        aria-hidden="true"
      />
      <div
        className="orbit-spin absolute inset-[30%] rounded-full border border-dashed border-accent/30"
        style={{ "--spin-duration": "40s" } as CSSProperties}
        aria-hidden="true"
      />

      <div aria-hidden="true">
        <Ring nets={inner} radius={33} duration={70} />
        <Ring nets={outer} radius={44} duration={110} reverse />
      </div>

      {/* centre mark */}
      <div className="absolute inset-[34%] z-[5] flex items-center justify-center rounded-full border border-accent/30 bg-surface/80 shadow-[0_0_80px_-10px_var(--glow)] backdrop-blur">
        <LogoMark className="size-[70%] text-accent drop-shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
      </div>

      {/* floating evidence cards */}
      <FloatCard className="top-[4%] -left-[2%] hidden sm:block" delay={0}>
        <p className="flex items-center gap-1.5 tracking-widest text-subtle uppercase">
          <Fingerprint className="size-3.5 text-accent" aria-hidden="true" /> zk proof
        </p>
        <p className="mt-1.5 text-sm text-text">groth16 · bn254</p>
        <p className="mt-1 flex items-center gap-1 text-success">
          <Check className="size-3" aria-hidden="true" /> valid proof accepted
        </p>
        <p className="flex items-center gap-1 text-danger">
          <X className="size-3" aria-hidden="true" /> tampered proof rejected
        </p>
      </FloatCard>

      <FloatCard className="top-[44%] -right-[3%]" delay={1.2}>
        <p className="flex items-center gap-1.5 tracking-widest text-subtle uppercase">
          <ShieldCheck className="size-3.5 text-accent" aria-hidden="true" /> verifier
        </p>
        <p className="mt-1.5 text-sm text-text">
          {verified}/{mainnet.length} mainnets
        </p>
        <p className="mt-1 text-subtle">
          {sepoliaGas ? `${Number(sepoliaGas).toLocaleString("en-US")} gas · sepolia` : "probe"}
        </p>
      </FloatCard>

      <FloatCard className="bottom-[3%] left-[2%] hidden sm:block" delay={2.4}>
        <p className="flex items-center gap-1.5 tracking-widest text-subtle uppercase">
          <Lock className="size-3.5 text-accent" aria-hidden="true" /> pool · sepolia
        </p>
        <p className="mt-1.5 text-sm text-text">≤ 0.01 ETH / deposit</p>
        <p className="mt-1 text-subtle">ragequit always open</p>
      </FloatCard>
    </div>
  );
}
