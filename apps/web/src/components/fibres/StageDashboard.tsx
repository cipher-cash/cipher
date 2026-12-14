import { VERIFIER_PROBES, findChain, getDeployment } from "@cipher-protocol/chain-config";
import { ArrowRight, Boxes, Globe, LayoutDashboard, ScrollText, ShieldCheck } from "lucide-react";

const SEPOLIA = 11155111;
const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—");

/**
 * Dashboard preview at the end of the fibre story. Every figure comes from a generated deployment
 * manifest or recorded probe evidence; deployment parameters are the values passed at deploy time.
 */
export function StageDashboard() {
  const d = getDeployment(SEPOLIA);
  const probes = VERIFIER_PROBES.mainnet;
  const gas = probes.reports
    .filter((r) => r.outcome === "verified" && r.estimatedGas)
    .map((r) => ({
      name: findChain(r.chainId)?.network.displayName ?? r.network,
      gas: Number(r.estimatedGas),
    }))
    .sort((a, b) => b.gas - a.gas)
    .slice(0, 5);
  const max = Math.max(...gas.map((g) => g.gas), 1);
  const verified = probes.reports.filter((r) => r.outcome === "verified").length;
  const sepoliaGas = VERIFIER_PROBES.testnet.reports.find(
    (r) => r.chainId === SEPOLIA,
  )?.estimatedGas;

  const kpis = [
    ["Contracts on Sepolia", String(Object.keys(d.contracts).length), "manifest"],
    [
      "Proof verification",
      sepoliaGas ? `${Math.round(Number(sepoliaGas) / 1000)}k gas` : "—",
      "Sepolia probe",
    ],
    ["Protocol fee", "10 bps", "deploy config"],
    ["Max deposit", "0.01 ETH", "deploy config"],
  ] as const;
  const tiles = [
    ["Privacy pool", d.contracts["PrivacyPool.NATIVE"]],
    ["Withdraw verifier", d.contracts.WithdrawVerifier],
    ["Access control", d.contracts.AccessControlManager],
    ["Emergency pause", d.contracts.EmergencyPauseManager],
  ] as const;
  const nav = [
    [LayoutDashboard, "Dashboard", "/app"],
    [Globe, "Networks", "/app/networks"],
    [Boxes, "Assets", "/app/assets"],
    [ScrollText, "Activity", "/app/activity"],
    [ShieldCheck, "Security", "/app/security"],
  ] as const;

  return (
    <div className="fs-dash">
      <aside className="fs-dash-side">
        <p className="fs-dash-brand">CIPHER</p>
        <nav>
          {nav.map(([Icon, label, href], i) => (
            <a key={label} href={href} className={i === 0 ? "is-active" : undefined}>
              <Icon aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
      </aside>
      <div className="fs-dash-main">
        <div className="fs-dash-head">
          <h3>Protocol overview</h3>
          <div className="fs-dash-chips">
            <span>Sepolia testnet</span>
            <span>Dev proving keys</span>
          </div>
        </div>
        <div className="fs-dash-kpis">
          {kpis.map(([label, value, src]) => (
            <div key={label}>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{src}</small>
            </div>
          ))}
        </div>
        <div className="fs-dash-bar">
          <span>
            Mainnet <strong>blocked</strong> until independent audits and a trusted-setup ceremony
          </span>
          <a href="/app/security">
            Readiness gates <ArrowRight aria-hidden="true" />
          </a>
        </div>
        <div className="fs-dash-grid">
          <section className="fs-dash-card">
            <h4>Verifier gas · mainnet probe</h4>
            <div className="fs-bars" role="list">
              {gas.map((g) => (
                <div key={g.name} role="listitem" className="fs-bar">
                  <span className="fs-bar-val">{Math.round(g.gas / 1000)}k</span>
                  <span className="fs-bar-col" style={{ height: `${(g.gas / max) * 86}%` }} />
                  <span className="fs-bar-label">
                    {g.name.replace(/ (Mainnet|One|PoS|C-Chain)$/, "")}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="fs-dash-card">
            <h4>Latest</h4>
            <ul className="fs-news">
              <li>
                <strong>Deployed to Sepolia</strong>
                <span>
                  {Object.keys(d.contracts).length} contracts from block{" "}
                  {d.deployedAtBlock?.toLocaleString("en-US") ?? "—"}
                </span>
              </li>
              <li>
                <strong>Groth16 verifier probe</strong>
                <span>
                  Correct on {verified}/{probes.reports.length} mainnets ·{" "}
                  {probes.probedAt.slice(0, 10)}
                </span>
              </li>
            </ul>
          </section>
        </div>
        <section className="fs-dash-card">
          <h4>Contracts</h4>
          <div className="fs-tiles">
            {tiles.map(([label, addr]) => (
              <a
                key={label}
                href={addr ? `https://sepolia.etherscan.io/address/${addr}` : undefined}
                target="_blank"
                rel="noreferrer"
              >
                <span>{label}</span>
                <strong>{short(addr)}</strong>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
