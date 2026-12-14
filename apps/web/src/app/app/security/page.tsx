import { Pill } from "@/components/Pill";
import { Card } from "@/components/ui";

const ROLES = [
  ["Default admin", "Grant/revoke roles", "2-step transfer, ≥ 1 day delay", "Timelock ← multisig"],
  ["Asset manager", "List assets, set caps", "Deposits only; maxDeposit ≤ poolCap", "Timelock"],
  ["Verifier admin", "Register verifier versions", "Append-only, versions increase", "Timelock"],
  ["Fee manager", "Set fee and recipient", "≤ 0.5% hard cap", "Timelock"],
  ["Compliance admin", "Set sanctions oracle", "Fails closed", "Timelock"],
  ["ASP", "Publish association roots", "Last 32 roots accepted", "ASP multisig"],
  [
    "Guardian",
    "Pause new deposits",
    "≤ 3 days, 1-day cooldown, exits never paused",
    "Security multisig",
  ],
] as const;

export default function SecurityPage() {
  return (
    <div className="grid gap-4">
      <div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-subtle uppercase">
          <span className="text-accent">~</span>/app/security
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Security center</h1>
        <p className="mt-1 text-muted">
          What is protected, who holds which power, and what is not done yet.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Audit status">
          <Pill tone="warning">Not audited</Pill>
          <p className="mt-3 text-sm text-muted">
            No independent security or cryptographic review has been completed.
          </p>
        </Card>
        <Card title="Trusted setup">
          <Pill tone="danger">Development keys</Pill>
          <p className="mt-3 text-sm text-muted">
            Verifier keys come from a single-party local setup and are insecure. A multi-party
            ceremony is required before any production use.
          </p>
        </Card>
        <Card title="Custody">
          <Pill tone="success">Non-custodial</Pill>
          <p className="mt-3 text-sm text-muted">
            No function lets any role move, freeze or seize deposits. Ragequit always lets
            depositors exit.
          </p>
        </Card>
      </div>
      <Card title="Privileged roles">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-subtle uppercase">
                <th scope="col" className="py-2">
                  Role
                </th>
                <th scope="col">Power</th>
                <th scope="col">Hard limit</th>
                <th scope="col">Expected holder</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map(([role, power, limit, holder]) => (
                <tr key={role} className="border-t border-border/70">
                  <th scope="row" className="py-2.5 text-left font-semibold">
                    {role}
                  </th>
                  <td className="text-muted">{power}</td>
                  <td className="text-muted">{limit}</td>
                  <td className="text-muted">{holder}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Report a vulnerability">
        <p className="text-sm text-muted">
          Report privately via the repository&apos;s private vulnerability reporting. Never post
          note secrets or private keys anywhere — no one from CIPHER will ever ask for them.
        </p>
      </Card>
    </div>
  );
}
