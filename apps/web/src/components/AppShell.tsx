"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  Activity,
  BarChart3,
  Boxes,
  LayoutDashboard,
  Network,
  Settings,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { GithubIconLink } from "./GithubLink";
import { Logo } from "./Logo";
import { NetworkBanner } from "./NetworkBanner";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/networks", label: "Networks", icon: Network },
  { href: "/app/assets", label: "Assets", icon: Boxes },
  { href: "/app/activity", label: "Activity", icon: Activity },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/security", label: "Security", icon: ShieldCheck },
  { href: "/app/settings", label: "Settings", icon: Settings },
  { href: "/docs", label: "Docs", icon: BookOpen },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen w-full gap-4 p-4 2xl:gap-6 2xl:p-6">
      <aside className="glass sticky top-4 hidden h-[calc(100vh-2rem)] w-60 shrink-0 flex-col rounded-md p-4 lg:flex">
        <Link href="/" aria-label="CIPHER home" className="px-2 py-2">
          <Logo />
        </Link>
        <p className="mt-6 px-3 font-mono text-[10px] tracking-[0.2em] text-subtle uppercase">
          Console
        </p>
        <nav aria-label="App" className="mt-2 flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-3 rounded-sm px-3 font-mono text-xs tracking-wider uppercase transition-colors",
                  active
                    ? "bg-accent/10 text-accent before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-accent"
                    : "text-muted hover:bg-text/5 hover:text-text",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-sm border border-border p-3 font-mono text-[11px] leading-relaxed text-subtle">
          <p className="flex items-center gap-2 text-muted">
            <span className="led" aria-hidden="true" /> SEPOLIA TESTNET
          </p>
          <p className="mt-1">pre-audit · dev keys</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <header className="glass flex h-14 items-center justify-between gap-3 rounded-md px-4">
          <Link href="/" className="lg:hidden" aria-label="CIPHER home">
            <Logo />
          </Link>
          <nav aria-label="App (mobile)" className="flex gap-1 overflow-x-auto lg:hidden">
            {NAV.slice(0, 4).map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="rounded-sm px-2 py-1 font-mono text-[11px] tracking-wider text-muted uppercase hover:bg-text/10"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <GithubIconLink />
            <ThemeToggle />
            <ConnectButton chainStatus="icon" showBalance={false} accountStatus="address" />
          </div>
        </header>
        <NetworkBanner />
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
