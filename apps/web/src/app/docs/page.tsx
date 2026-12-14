import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { GithubMark } from "@/components/GithubLink";
import { REPO_URL } from "@/lib/content";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "CIPHER — Documentation" };

const SECTIONS = [
  {
    id: "overview",
    title: "Overview",
    body: "CIPHER is a bounded privacy pool per asset and per chain. Deposits are screened and capped. Withdrawals prove, in zero knowledge, membership in the pool's commitment tree and in an association set approved by an Association Set Provider. Depositors can always exit publicly via ragequit.",
  },
  {
    id: "sdk",
    title: "SDK quickstart",
    code: `import { CipherClient } from "@cipher-protocol/sdk";

// Sepolia (11155111): addresses come from the generated deployment manifest.
const client = new CipherClient({ chainId: 11155111 });
if (client.isDeployed()) {
  const status = await client.getProtocolStatus();
}
// Chains without a manifest throw NOT_DEPLOYED instead of inventing addresses.`,
  },
  {
    id: "api",
    title: "Public API",
    code: `GET /health
GET /v1/networks
GET /v1/networks/:chainId
GET /v1/pools/:chainId/:address/events?event=&afterBlock=&afterLogIndex=&limit=
GET /v1/pools/:chainId/:address/stats`,
  },
  {
    id: "security",
    title: "Security model",
    body: "No admin function moves funds. Pauses are scoped to deposits, time-boxed and rate-limited. Fees have a compile-time ceiling. The verifier registry is append-only. Nothing is audited yet; development verifier keys are insecure.",
  },
];

export default function DocsPage() {
  return (
    <>
      <div className="w-full px-4 py-8 md:px-10 2xl:px-16">
        <header className="glass flex h-14 items-center justify-between rounded-md px-4">
          <Link href="/" aria-label="CIPHER home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("ghost", "h-9")}
            >
              <GithubMark className="size-4" /> GitHub
            </a>
            <Link href="/app" className={buttonClass("outline", "h-9")}>
              Launch app
            </Link>
          </div>
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr] lg:gap-16">
          <aside className="lg:sticky lg:top-8 lg:self-start">
            <p className="font-mono text-[10px] tracking-[0.2em] text-subtle uppercase">Contents</p>
            <nav aria-label="On this page" className="mt-3 flex flex-col border-l border-border">
              {SECTIONS.map((s, i) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="-ml-px border-l border-transparent px-4 py-1.5 font-mono text-xs tracking-wider text-muted uppercase hover:border-accent hover:text-accent"
                >
                  <span className="text-subtle">{String(i + 1).padStart(2, "0")}</span> {s.title}
                </a>
              ))}
            </nav>
          </aside>

          <article className="min-w-0 max-w-3xl">
            <p className="font-mono text-xs tracking-[0.2em] text-accent uppercase">{"// docs"}</p>
            <h1 className="mt-3 font-display text-5xl font-bold tracking-[-0.03em]">
              Documentation
            </h1>
            <p className="mt-4 text-muted">
              Full design documents live in the repository under{" "}
              <code className="font-mono text-accent">docs/</code> and{" "}
              <code className="font-mono text-accent">circuits/specifications/</code>.
            </p>
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} className="mt-14 border-t border-border pt-8">
                <h2 className="flex items-baseline gap-3 font-display text-2xl font-bold">
                  <span className="font-mono text-sm text-accent">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {s.title}
                </h2>
                {s.body && <p className="mt-3 leading-relaxed text-muted">{s.body}</p>}
                {s.code && (
                  <pre className="ticks mt-4 overflow-x-auto rounded-md border border-border p-4 font-mono text-xs leading-relaxed">
                    {s.code}
                  </pre>
                )}
              </section>
            ))}
          </article>
        </div>
      </div>
      <Footer />
    </>
  );
}
