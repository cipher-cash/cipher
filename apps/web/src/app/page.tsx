import {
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
import { FibreStory } from "@/components/fibres/FibreStory";
import { StageDashboard } from "@/components/fibres/StageDashboard";
import { Logo } from "@/components/Logo";
import { Navbar } from "@/components/Navbar";
import { NetworkMatrix } from "@/components/NetworkMatrix";
import { Pill, type Tone } from "@/components/Pill";
import {
  FAQ,
  FEATURES,
  NAV_LINKS,
  PHASES,
  SECURITY_POINTS,
  SMALL_FEATURES,
  type Status,
} from "@/lib/content";
import "./fibres.css";

const STATUS_TONE: Record<Status, Tone> = {
  Done: "success",
  "In progress": "accent",
  Specified: "info",
  Planned: "neutral",
};

const FEATURE_ICONS = [EyeOff, ShieldCheck, Layers, KeyRound] as const;
const SMALL_ICONS = [ShieldAlert, Users, SquareTerminal] as const;

const WRAP = "mx-auto w-full max-w-[1400px] px-4 md:px-8";

function SectionHeading({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: string;
  lead: string;
}) {
  return (
    <div className="grid gap-6 border-t border-border pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
      <div>
        <p className="font-mono text-xs tracking-widest text-accent uppercase">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-5xl lg:text-6xl">
          {title}
        </h2>
      </div>
      <p className="text-lg text-muted lg:pb-2">{lead}</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="top" className="relative flex flex-col gap-24 pb-24 md:gap-40">
        {/* Hero: scroll-driven fibre story (WebGL2) */}
        <FibreStory dashboard={<StageDashboard />} />

        {/* Protocol */}
        <section id="protocol" className={WRAP}>
          <SectionHeading
            eyebrow="Protocol"
            title="Confidential by default. Accountable by design."
            lead="Every capability ships with its specification, its limits and its status. Nothing here is live until it is tested, reviewed and deployed."
          />
          <div className="mt-16 grid gap-4 md:grid-cols-2">
            {FEATURES.map((f, i) => {
              const Icon = FEATURE_ICONS[i] ?? Layers;
              return (
                <article
                  key={f.title}
                  className="flex flex-col rounded-[28px] border border-border bg-surface p-6 md:p-8"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Pill tone={STATUS_TONE[f.status]}>{f.status}</Pill>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-bold tracking-tight">{f.title}</h3>
                  <p className="mt-2 text-muted">{f.body}</p>
                  <pre className="mt-6 overflow-x-auto rounded-2xl border border-border bg-surface-2 p-4 font-mono text-xs leading-relaxed text-muted">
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
                <div key={f.title} className="rounded-[24px] border border-border bg-surface p-6">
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
            eyebrow="Networks"
            title="Twelve chains. Zero assumptions."
            lead="Each network gets an independent deployment, its own addresses and its own gas profile. Compatibility is probed on-chain, not presumed — ZKsync Era runs on a separate toolchain."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["24", "chain IDs in the registry (12 mainnets, 12 testnets)"],
              ["12", "contracts live on Sepolia — none on any mainnet"],
              ["5", "read-only opcode and precompile probes per chain"],
              ["1", "custom-VM network needing its own compiler path"],
            ].map(([n, label]) => (
              <div key={label} className="rounded-[24px] border border-border bg-surface p-6">
                <p className="font-display text-5xl font-bold tracking-tight">{n}</p>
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
            eyebrow="Security"
            title="Honest about what is not done yet."
            lead="CIPHER is pre-audit software. Mainnet is gated on independent security, cryptographic and legal review — and on a clean testnet record."
          />
          <div className="mt-16 grid gap-4 md:grid-cols-3">
            {SECURITY_POINTS.map((p) => (
              <div key={p.title} className="rounded-[24px] border border-border bg-surface p-6">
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
            eyebrow="Roadmap"
            title="One phase at a time."
            lead="Each phase ends with passing tests and a written report. Status below reflects the repository, not intentions."
          />
          <ol className="mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PHASES.map((p, i) => (
              <li
                key={p.title}
                className="flex gap-4 rounded-[24px] border border-border bg-surface p-5"
              >
                <span className="font-mono text-sm text-subtle">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{p.title}</h3>
                    {p.status === "Done" ? (
                      <CircleCheck className="size-5 shrink-0 text-success" aria-label="Done" />
                    ) : (
                      <CircleDashed className="size-5 shrink-0 text-subtle" aria-label={p.status} />
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* FAQ */}
        <section id="faq" className={WRAP}>
          <div className="grid gap-10 border-t border-border pt-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="font-mono text-xs tracking-widest text-accent uppercase">FAQ</p>
              <h2 className="mt-3 font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] md:text-5xl lg:text-6xl">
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
                    <span className="font-mono text-sm text-subtle">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 text-lg font-semibold">{q.q}</span>
                    <Plus
                      className="size-5 text-subtle transition-transform group-open:rotate-45"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 pl-10 text-muted">{q.a}</p>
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
            <div className="grid grid-cols-2 gap-10 text-sm">
              <div>
                <h4 className="font-semibold">Protocol</h4>
                <ul className="mt-3 space-y-2 text-muted">
                  {NAV_LINKS.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} className="hover:text-text">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold">Status</h4>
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
            className="mt-16 font-display text-[clamp(4rem,19vw,16rem)] leading-[0.8] font-bold tracking-[-0.05em] text-text/[0.06] select-none"
          >
            CIPHER
          </p>
          <div className="mt-8 flex flex-col justify-between gap-2 text-xs text-subtle sm:flex-row">
            <p>© 2026 CIPHER Protocol contributors</p>
            <p>Pre-audit software · Do not use with real funds</p>
          </div>
        </div>
      </footer>
    </>
  );
}
