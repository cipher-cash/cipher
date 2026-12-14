import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  EyeOff,
  FileCode2,
  KeyRound,
  Layers,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SquareTerminal,
  Users,
} from "lucide-react";
import { buttonClass } from "@/components/Button";
import { GithubMark } from "@/components/GithubLink";
import { ChainStrip } from "@/components/landing/ChainStrip";
import { StatusConsole } from "@/components/landing/StatusConsole";
import { ZkPipeline } from "@/components/landing/ZkPipeline";
import { Logo } from "@/components/Logo";
import { Navbar } from "@/components/Navbar";
import { NetworkMatrix } from "@/components/NetworkMatrix";
import { Pill, type Tone } from "@/components/Pill";
import {
  FAQ,
  FEATURES,
  NAV_LINKS,
  PHASES,
  REPO_URL,
  SECURITY_POINTS,
  SMALL_FEATURES,
  type Status,
} from "@/lib/content";

const STATUS_TONE: Record<Status, Tone> = {
  Done: "success",
  "In progress": "accent",
  Specified: "info",
  Planned: "neutral",
};

const FEATURE_ICONS = [EyeOff, ShieldCheck, Layers, KeyRound] as const;
const SMALL_ICONS = [ShieldAlert, Users, SquareTerminal] as const;
// Full-bleed content with gutters that grow on wide screens (no centred max-width column).
const WRAP = "w-full px-5 md:px-10 2xl:px-16";

function SectionHeading({
  index,
  eyebrow,
  title,
  lead,
}: {
  index: string;
  eyebrow: string;
  title: string;
  lead: string;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
      <div>
        <p className="flex items-center gap-3 font-mono text-xs tracking-[0.2em] text-accent uppercase">
          <span className="text-subtle">§{index}</span>
          <span className="h-px w-10 bg-accent/60" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 className="mt-4 font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-5xl 2xl:text-6xl">
          {title}
        </h2>
      </div>
      <p className="text-lg text-muted lg:pb-1.5 2xl:text-xl">{lead}</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="top" className="relative flex flex-col gap-28 pb-24 md:gap-36">
        {/* Hero */}
        <section className="relative overflow-hidden pt-28 pb-16 [mask-image:linear-gradient(to_bottom,black_85%,transparent)] md:pt-36">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-24 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-accent/[0.07] blur-[120px]"
          />
          <div
            className={`${WRAP} relative grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14`}
          >
            <div>
              <p className="flex flex-wrap items-center gap-3 font-mono text-xs tracking-[0.2em] text-accent uppercase">
                <span>{"// zero-knowledge privacy protocol"}</span>
                <Pill tone="warning">pre-audit · testnet</Pill>
              </p>
              <h1 className="mt-6 font-display text-[clamp(3rem,7vw,8rem)] leading-[0.92] font-bold tracking-[-0.045em]">
                Privacy,
                <br />
                <span className="caret bg-gradient-to-r from-accent to-violet bg-clip-text text-transparent">
                  proven
                </span>
              </h1>
              <p className="mt-8 max-w-xl text-lg text-balance text-muted md:text-xl 2xl:max-w-2xl 2xl:text-2xl">
                Open, non-custodial privacy infrastructure for EVM networks. Groth16 proofs keep
                details confidential; bounded pools, association sets and a public exit keep the
                system accountable.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <a href="/app" className={buttonClass("primary", "h-11 px-5")}>
                  Launch app <ArrowRight className="size-4" />
                </a>
                <a href="/docs" className={buttonClass("outline", "h-11 px-5")}>
                  Read the spec
                </a>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClass("ghost", "h-11 px-4")}
                >
                  <GithubMark className="size-4" /> Source
                </a>
              </div>
              <dl className="mt-14 grid max-w-xl grid-cols-2 2xl:max-w-2xl border-t border-l border-border sm:grid-cols-4">
                {[
                  ["24", "chain ids probed"],
                  ["12/12", "mainnets verify"],
                  ["≤50", "bps fee cap"],
                  ["0", "admin fund access"],
                ].map(([v, l]) => (
                  <div key={l} className="border-r border-b border-border p-3">
                    <dd className="font-mono text-2xl font-semibold text-text">{v}</dd>
                    <dt className="mt-1 font-mono text-[10px] tracking-wider text-subtle uppercase">
                      {l}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>
            <ZkPipeline />
          </div>
        </section>

        <ChainStrip />

        {/* Live status */}
        <section id="status" className={WRAP}>
          <SectionHeading
            index="01"
            eyebrow="Deployment"
            title="Live on Sepolia. Nowhere else."
            lead="Twelve contracts on the Sepolia testnet, verified on-chain after deployment. Values below come from the generated manifest and recorded probes — nothing is typed by hand."
          />
          <div className="mt-12">
            <StatusConsole />
          </div>
        </section>

        {/* Protocol */}
        <section id="protocol" className={WRAP}>
          <SectionHeading
            index="02"
            eyebrow="Protocol"
            title="Confidential by default. Accountable by design."
            lead="Every capability ships with its specification, its limits and its status. Nothing here is live until it is tested, reviewed and deployed."
          />
          <div className="mt-12 grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2 2xl:grid-cols-4">
            {FEATURES.map((f, i) => {
              const Icon = FEATURE_ICONS[i] ?? Layers;
              return (
                <article key={f.title} className="flex flex-col bg-surface p-6 md:p-8">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-3 font-mono text-xs text-subtle">
                      <span className="flex size-9 items-center justify-center rounded-sm border border-accent/40 bg-accent-soft text-accent">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      0{i + 1}
                    </span>
                    <Pill tone={STATUS_TONE[f.status]}>{f.status}</Pill>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-bold tracking-tight">{f.title}</h3>
                  <p className="mt-2 text-muted">{f.body}</p>
                  <pre className="mt-6 overflow-x-auto rounded-sm border border-border bg-bg/60 p-4 font-mono text-xs leading-relaxed text-muted">
                    {f.code}
                  </pre>
                </article>
              );
            })}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {SMALL_FEATURES.map((f, i) => {
              const Icon = SMALL_ICONS[i] ?? FileCode2;
              return (
                <div key={f.title} className="ticks rounded-md border border-border p-6">
                  <Icon className="size-5 text-accent" aria-hidden="true" />
                  <h3 className="mt-4 font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm text-muted">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Networks */}
        <section id="networks" className={WRAP}>
          <SectionHeading
            index="03"
            eyebrow="Networks"
            title="Twelve chains. Zero assumptions."
            lead="Each network gets an independent deployment, its own addresses and its own gas profile. Compatibility is probed on-chain, not presumed — ZKsync Era runs on a separate toolchain."
          />
          <div className="mt-12 grid grid-cols-2 border-t border-l border-border lg:grid-cols-4">
            {[
              ["24", "chain IDs in the registry (12 mainnets, 12 testnets)"],
              ["12", "contracts live on Sepolia — none on any mainnet"],
              ["5", "read-only opcode and precompile probes per chain"],
              ["1", "custom-VM network needing its own compiler path"],
            ].map(([n, label]) => (
              <div key={label} className="border-r border-b border-border bg-surface/60 p-6">
                <p className="font-mono text-4xl font-semibold tracking-tight text-accent">{n}</p>
                <p className="mt-2 text-sm text-muted">{label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <NetworkMatrix />
          </div>
        </section>

        {/* Security */}
        <section id="security" className={WRAP}>
          <SectionHeading
            index="04"
            eyebrow="Security"
            title="Honest about what is not done yet."
            lead="CIPHER is pre-audit software. Mainnet is gated on independent security, cryptographic and legal review — and on a clean testnet record."
          />
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {SECURITY_POINTS.map((p) => (
              <div key={p.title} className="ticks rounded-md border border-border p-6">
                <Pill tone={p.tone}>{p.tag}</Pill>
                <h3 className="mt-4 font-display text-xl font-bold tracking-tight">{p.title}</h3>
                <p className="mt-2 text-sm text-muted">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Roadmap */}
        <section id="roadmap" className={WRAP}>
          <SectionHeading
            index="05"
            eyebrow="Roadmap"
            title="One phase at a time."
            lead="Each phase ends with passing tests and a written report. Status below reflects the repository, not intentions."
          />
          <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {PHASES.map((p, i) => {
              const done = p.status === "Done";
              const active = p.status === "In progress";
              return (
                <li
                  key={p.title}
                  className={`ticks flex gap-4 rounded-md border p-5 ${active ? "border-accent/50" : "border-border"}`}
                >
                  <span
                    className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-sm border font-mono text-[11px] ${
                      done
                        ? "border-success/50 text-success"
                        : active
                          ? "border-accent text-accent shadow-[0_0_14px_var(--glow)]"
                          : "border-border text-subtle"
                    }`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{p.title}</h3>
                      {done ? (
                        <CircleCheck className="size-4 shrink-0 text-success" aria-label="Done" />
                      ) : (
                        <CircleDashed
                          className={`size-4 shrink-0 ${active ? "text-accent" : "text-subtle"}`}
                          aria-label={p.status}
                        />
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted">{p.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* FAQ */}
        <section id="faq" className={WRAP}>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="flex items-center gap-3 font-mono text-xs tracking-[0.2em] text-accent uppercase">
                <span className="text-subtle">§06</span>
                <span className="h-px w-10 bg-accent/60" aria-hidden="true" />
                FAQ
              </p>
              <h2 className="mt-4 font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] md:text-5xl">
                Questions, answered plainly.
              </h2>
              <p className="mt-4 text-lg text-muted">
                If something here sounds too good to be true, it is not in this list.
              </p>
            </div>
            <div className="divide-y divide-border border-y border-border">
              {FAQ.map((q, i) => (
                <details key={q.q} className="group py-5">
                  <summary className="flex cursor-pointer items-center gap-4">
                    <span className="font-mono text-xs text-accent">
                      Q{String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 text-lg font-semibold">{q.q}</span>
                    <Plus
                      className="size-4 text-subtle transition-transform group-open:rotate-45"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 pl-12 text-muted">{q.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border pt-16 pb-10">
        <div className={WRAP}>
          <div className="flex flex-col justify-between gap-10 md:flex-row">
            <div className="max-w-sm">
              <Logo />
              <p className="mt-3 text-sm text-muted">Universal EVM Privacy Infrastructure.</p>
            </div>
            <div className="grid grid-cols-2 gap-10 font-mono text-xs tracking-wider uppercase">
              <div>
                <h4 className="text-subtle">Protocol</h4>
                <ul className="mt-3 space-y-2 text-muted">
                  {NAV_LINKS.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} className="hover:text-accent">
                        {l.label}
                      </a>
                    </li>
                  ))}
                  <li>
                    <a
                      href={REPO_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-accent"
                    >
                      <GithubMark className="size-3.5" /> GitHub
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-subtle">Status</h4>
                <ul className="mt-3 space-y-2 text-muted">
                  <li>Not audited</li>
                  <li>Sepolia testnet only</li>
                  <li>Testnet first</li>
                </ul>
              </div>
            </div>
          </div>
          <p
            aria-hidden="true"
            className="mt-16 font-mono text-[clamp(3rem,15vw,13rem)] leading-[0.8] font-bold tracking-[0.05em] text-transparent select-none [-webkit-text-stroke:1px_var(--color-border-strong)]"
          >
            CIPHER
          </p>
          <div className="mt-8 flex flex-col justify-between gap-2 font-mono text-[11px] tracking-wider text-subtle uppercase sm:flex-row">
            <p>
              © 2026 CIPHER Protocol contributors ·{" "}
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-accent">
                cipher-cash/cipher
              </a>
            </p>
            <p>Pre-audit software · Do not use with real funds</p>
          </div>
        </div>
      </footer>
    </>
  );
}
