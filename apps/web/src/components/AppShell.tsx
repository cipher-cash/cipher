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
    <div className="mx-auto flex min-h-screen max-w-[1600px] gap-4 p-4">
      <aside className="glass sticky top-4 hidden h-[calc(100vh-2rem)] w-60 shrink-0 flex-col rounded-[28px] p-4 lg:flex">
        <Link href="/" aria-label="CIPHER home" className="px-2 py-2">
          <Logo />
        </Link>
        <nav aria-label="App" className="mt-6 flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-full px-3 text-sm font-semibold transition-colors",
                  active ? "bg-text text-bg" : "text-text/65 hover:bg-text/10 hover:text-text",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
        <p className="mt-auto px-2 text-xs text-subtle">Pre-audit · testnet-first</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <header className="glass flex h-16 items-center justify-between gap-3 rounded-[28px] px-4">
          <Link href="/" className="lg:hidden" aria-label="CIPHER home">
            <Logo />
          </Link>
          <nav aria-label="App (mobile)" className="flex gap-1 overflow-x-auto lg:hidden">
            {NAV.slice(0, 4).map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="rounded-full px-2 py-1 text-xs font-semibold text-text/70 hover:bg-text/10"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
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
