/**
 * Schematic of the withdrawal pipeline as an animated circuit: deposits become Poseidon commitments
 * in the Merkle tree; the Groth16 proof combines tree membership with the ASP association set; the
 * on-chain verifier releases the withdrawal. Ragequit is the public exit. Figures are from SPEC.md
 * and the recorded Sepolia verifier probe.
 */
const NODES = [
  { x: 20, y: 30, title: "Deposit", sub: "value · label · cap" },
  { x: 225, y: 30, title: "Commitment", sub: "Poseidon(v, l, n, s)" },
  { x: 430, y: 30, title: "Merkle tree", sub: "depth 20 · 64 roots" },
  { x: 20, y: 193, title: "ASP set", sub: "association root" },
  { x: 430, y: 193, title: "Verifier", sub: "on-chain · ~247k gas" },
  { x: 430, y: 356, title: "Withdraw", sub: "recipient · change" },
  { x: 20, y: 356, title: "Ragequit", sub: "public exit, always", violet: true },
] as const;

const TRACES = [
  { d: "M170 57 H225", delay: 0 },
  { d: "M375 57 H430", delay: 0.5 },
  { d: "M505 84 V132 H300 V168", delay: 1.0 },
  { d: "M170 220 H223", delay: 1.4 },
  { d: "M377 220 H430", delay: 1.9 },
  { d: "M505 247 V356", delay: 2.4 },
  { d: "M20 57 H8 V383 H20", delay: 0.8, violet: true },
] as const;

export function ZkPipeline() {
  return (
    <figure className="glass rounded-md p-4 md:p-5">
      <figcaption className="flex items-center justify-between font-mono text-[11px] tracking-wider text-subtle uppercase">
        <span>
          <span className="text-accent">fig.01</span> withdrawal circuit
        </span>
        <span className="hidden sm:inline">withdraw.circom · groth16</span>
      </figcaption>
      <svg
        viewBox="0 0 600 420"
        className="mt-3 w-full"
        role="img"
        aria-label="Deposit to commitment to Merkle tree; the zero-knowledge proof combines tree membership with the association set; the on-chain verifier releases the withdrawal. Ragequit is a public exit."
      >
        <defs>
          <pattern id="zk-dots" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" className="fill-border-strong" />
          </pattern>
        </defs>

        {TRACES.map((t) => (
          <g key={t.d}>
            <path
              d={t.d}
              fill="none"
              strokeWidth="1.5"
              className="stroke-border-strong"
              strokeDasharray={"violet" in t ? "4 4" : undefined}
            />
            <path
              d={t.d}
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={400}
              className={`trace-pulse ${"violet" in t ? "stroke-violet" : "stroke-accent"}`}
              style={{ animationDelay: `${t.delay}s`, filter: "drop-shadow(0 0 4px currentColor)" }}
            />
          </g>
        ))}

        {NODES.map((n) => (
          <g key={n.title} transform={`translate(${n.x} ${n.y})`}>
            <rect width="150" height="54" rx="3" className="fill-surface stroke-border-strong" />
            <rect
              width="3"
              height="54"
              rx="1"
              className={"violet" in n ? "fill-violet" : "fill-accent"}
            />
            <text
              x="14"
              y="22"
              className={`font-mono text-[11px] font-semibold tracking-wider uppercase ${"violet" in n ? "fill-violet" : "fill-accent"}`}
            >
              {n.title}
            </text>
            <text x="14" y="40" className="fill-muted font-mono text-[10px]">
              {n.sub}
            </text>
          </g>
        ))}

        {/* The proof "chip" */}
        <g transform="translate(223 168)">
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i} className="stroke-border-strong" strokeWidth="1.5">
              <line x1={14 + i * 20} y1={-8} x2={14 + i * 20} y2={0} />
              <line x1={14 + i * 20} y1={104} x2={14 + i * 20} y2={112} />
            </g>
          ))}
          {Array.from({ length: 4 }, (_, i) => (
            <g key={i} className="stroke-border-strong" strokeWidth="1.5">
              <line x1={-8} y1={18 + i * 22} x2={0} y2={18 + i * 22} />
              <line x1={154} y1={18 + i * 22} x2={162} y2={18 + i * 22} />
            </g>
          ))}
          <rect
            width="154"
            height="104"
            rx="4"
            className="fill-surface-2 stroke-accent"
            strokeWidth="1.5"
          />
          <rect x="6" y="6" width="142" height="92" rx="2" fill="url(#zk-dots)" opacity="0.6" />
          <text
            x="77"
            y="44"
            textAnchor="middle"
            className="fill-text font-mono text-[15px] font-bold tracking-[0.2em]"
          >
            ZK PROOF
          </text>
          <text x="77" y="64" textAnchor="middle" className="fill-accent font-mono text-[10px]">
            groth16 · bn254
          </text>
          <text x="77" y="80" textAnchor="middle" className="fill-subtle font-mono text-[9px]">
            11,456 constraints
          </text>
        </g>
      </svg>
    </figure>
  );
}
