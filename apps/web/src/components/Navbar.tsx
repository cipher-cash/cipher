"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { NAV_LINKS } from "@/lib/content";
import { buttonClass } from "./Button";
import { GithubIconLink } from "./GithubLink";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="pointer-events-none fixed inset-x-3 top-3 z-50 md:inset-x-6 2xl:inset-x-10">
      <nav aria-label="Primary" className="glass pointer-events-auto relative rounded-md px-4">
        <div className="flex h-14 items-center justify-between gap-4">
          <a href="#top" aria-label="CIPHER Protocol home">
            <Logo />
          </a>
          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 lg:flex">
            {NAV_LINKS.map((l, i) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm px-3 font-mono text-xs tracking-wider text-muted uppercase transition-colors hover:bg-accent/10 hover:text-accent"
                >
                  <span className="text-subtle">{String(i + 1).padStart(2, "0")}</span>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 font-mono text-[11px] tracking-wider text-muted uppercase md:inline-flex">
              <span className="led" aria-hidden="true" />
              Sepolia
            </span>
            <GithubIconLink />
            <ThemeToggle />
            <a href="/app" className={buttonClass("primary", "hidden h-9 sm:inline-flex")}>
              Launch app
            </a>
            <button
              type="button"
              className="flex size-9 items-center justify-center rounded-md text-text/65 hover:bg-text/10 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <ul id="mobile-nav" className="flex flex-col gap-1 border-t border-border py-3 lg:hidden">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-sm px-3 py-2 font-mono text-sm tracking-wider text-muted uppercase hover:bg-accent/10 hover:text-accent"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <a href="/app" className="block px-3 py-2 font-mono text-sm text-accent uppercase">
                Launch app →
              </a>
            </li>
          </ul>
        )}
      </nav>
    </header>
  );
}
