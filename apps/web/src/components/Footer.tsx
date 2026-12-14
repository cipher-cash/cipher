import { NETWORKS, getDeployment } from "@cipher-protocol/chain-config";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { buttonClass } from "./Button";
import { ChainIcon } from "./ChainIcon";
import { GithubMark, XMark } from "./GithubLink";
import { Logo } from "./Logo";
import { REPO_URL, X_HANDLE, X_URL } from "@/lib/content";

const SEPOLIA = 11155111;
const blob = (path: string) => `${REPO_URL}/blob/main/${path}`;

type FooterLink = { label: string; href: string; external?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Protocol",
    links: [
      { label: "Status", href: "/#status" },
      { label: "How it works", href: "/#protocol" },
      { label: "Networks", href: "/#networks" },
      { label: "Roadmap", href: "/#roadmap" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "SDK quickstart", href: "/docs#sdk" },
      { label: "Public API", href: "/docs#api" },
      { label: "Circuit spec", href: blob("circuits/specifications/SPEC.md"), external: true },
      { label: "Source code", href: REPO_URL, external: true },
    ],
  },
  {
    title: "Security",
    links: [
      { label: "Security model", href: "/docs#security" },
      { label: "Threat model", href: blob("docs/THREAT_MODEL.md"), external: true },
      { label: "Audit prep", href: blob("docs/security/AUDIT_PREP.md"), external: true },
      { label: "Mainnet readiness", href: blob("docs/MAINNET_READINESS.md"), external: true },
      { label: "Report a vulnerability", href: blob("SECURITY.md"), external: true },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Architecture", href: blob("docs/ARCHITECTURE.md"), external: true },
      { label: "Chain compatibility", href: blob("docs/CHAIN_COMPATIBILITY.md"), external: true },
      { label: "Deployment runbook", href: blob("docs/DEPLOYMENT.md"), external: true },
      { label: "Design system", href: blob("docs/DESIGN_SYSTEM.md"), external: true },
      { label: `X · @${X_HANDLE}`, href: X_URL, external: true },
      { label: "Launch app", href: "/app" },
    ],
  },
];

function FLink({ link }: { link: FooterLink }) {
  return (
    <a
      href={link.href}
      {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="group inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-text"
    >
      {link.label}
      {link.external && (
        <ArrowUpRight
          className="size-3 text-subtle transition-colors group-hover:text-accent"
          aria-hidden="true"
        />
      )}
    </a>
  );
}

/** Site footer: CTA band, link columns, live deployment status, supported chains, legal bar. */
export function Footer() {
  const d = getDeployment(SEPOLIA);
  const pool = d.contracts["PrivacyPool.NATIVE"];
  const nets = [...NETWORKS].sort((a, b) => a.rolloutPriority - b.rolloutPriority);

  return (
    <footer className="relative mt-8 border-t border-border bg-surface/50">
      {/* CTA band */}
      <div className="border-b border-border">
        <div className="flex w-full flex-col items-start justify-between gap-6 px-5 py-12 md:flex-row md:items-center md:px-10 2xl:px-16">
          <div>
            <p className="font-mono text-xs tracking-[0.2em] text-accent uppercase">
              {"// build on cipher"}
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] md:text-4xl">
              Privacy you can verify, not just trust.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href="/app" className={buttonClass("primary", "h-11 px-5")}>
              Launch app <ArrowRight className="size-4" />
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("outline", "h-11 px-5")}
            >
              <GithubMark className="size-4" /> View source
            </a>
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid w-full gap-12 px-5 py-14 md:px-10 lg:grid-cols-[1.3fr_2.7fr] 2xl:px-16">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Open, non-custodial privacy infrastructure for EVM networks. Zero-knowledge proofs,
            bounded pools, public exits.
          </p>
          <div className="mt-6 rounded-md border border-border bg-bg/40 p-4 font-mono text-xs">
            <p className="flex items-center gap-2 tracking-wider text-muted uppercase">
              <span className="led" aria-hidden="true" /> Sepolia testnet
            </p>
            <dl className="mt-3 space-y-1.5 text-subtle">
              <div className="flex justify-between gap-4">
                <dt>Contracts</dt>
                <dd className="text-text">{Object.keys(d.contracts).length}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>From block</dt>
                <dd className="text-text">{d.deployedAtBlock?.toLocaleString("en-US") ?? "—"}</dd>
              </div>
              {pool && (
                <div className="flex justify-between gap-4">
                  <dt>Pool</dt>
                  <dd>
                    <a
                      href={`https://sepolia.etherscan.io/address/${pool}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-text hover:text-accent"
                    >
                      {pool.slice(0, 6)}…{pool.slice(-4)}
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="mt-6 flex items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="CIPHER on GitHub"
              className="flex size-9 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <GithubMark className="size-4" />
            </a>
            <a
              href={X_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={`CIPHER on X (@${X_HANDLE})`}
              className="flex size-9 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <XMark className="size-3.5" />
            </a>
          </div>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h3 className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
                {c.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <FLink link={l} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Supported chains */}
      <div className="border-t border-border">
        <div className="flex w-full flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:justify-between md:px-10 2xl:px-16">
          <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
            Target networks
          </p>
          <ul className="flex flex-wrap items-center gap-3">
            {nets.map((n) => (
              <li key={n.key} title={n.displayName}>
                <ChainIcon
                  network={n.key}
                  name={n.displayName}
                  className="size-6 opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0"
                />
                <span className="sr-only">{n.displayName}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Legal bar */}
      <div className="border-t border-border">
        <div className="flex w-full flex-col gap-3 px-5 py-6 font-mono text-[11px] tracking-wider text-subtle uppercase md:flex-row md:items-center md:justify-between md:px-10 2xl:px-16">
          <p>© 2026 CIPHER Protocol contributors</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-warning">Not audited</span>
            <span>Sepolia testnet only</span>
            <span>Do not use with real funds</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
