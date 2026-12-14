import type { Metadata } from "next";
import Link from "next/link";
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

const client = new CipherClient({ chainId: 84532 });
if (!client.isDeployed()) {
  // No deployment yet: the SDK throws NOT_DEPLOYED instead of inventing addresses.
}
const status = await client.getProtocolStatus();`,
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
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/" aria-label="CIPHER home">
        <Logo />
      </Link>
      <h1 className="mt-10 font-display text-5xl font-bold tracking-[-0.03em]">Documentation</h1>
      <p className="mt-3 text-muted">
        Full design documents live in the repository under <code className="font-mono">docs/</code>{" "}
        and
        <code className="font-mono"> circuits/specifications/</code>.
      </p>
      <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-full border border-border px-3 py-1 text-sm hover:bg-text/10"
          >
            {s.title}
          </a>
        ))}
      </nav>
      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className="mt-12">
          <h2 className="font-display text-2xl font-bold">{s.title}</h2>
          {s.body && <p className="mt-3 text-muted">{s.body}</p>}
          {s.code && (
            <pre className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface p-4 font-mono text-xs leading-relaxed">
              {s.code}
            </pre>
          )}
        </section>
      ))}
    </div>
  );
}
