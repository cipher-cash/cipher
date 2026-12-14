import { CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Loadable } from "@/lib/protocol";

export function Card({
  title,
  icon,
  action,
  children,
  className,
}: {
  title?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("ticks rounded-md border border-border p-5", className)}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold tracking-widest text-subtle uppercase">
              {icon}
              <span className="text-accent">{"// "}</span>
              {title}
            </h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-6 text-sm text-subtle">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> {label}…
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-dashed border-border-strong p-4 text-sm text-muted">
      <Inbox className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-md border border-danger/40 p-4 text-sm text-danger"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

/** Renders the four explicit states of a Loadable. */
export function StateView<T>({
  value,
  children,
}: {
  value: Loadable<T> | undefined;
  children: (data: T) => React.ReactNode;
}) {
  if (!value || value.state === "loading") return <Loading />;
  if (value.state === "empty") return <Empty>{value.reason}</Empty>;
  if (value.state === "error") return <ErrorNote>{value.message}</ErrorNote>;
  return <>{children(value.data)}</>;
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border/70 py-2.5 text-sm first:border-t-0">
      <dt className="text-subtle">{label}</dt>
      <dd className="min-w-0 truncate text-right font-mono text-[13px]">{children}</dd>
    </div>
  );
}
