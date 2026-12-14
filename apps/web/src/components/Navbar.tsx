"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { NAV_LINKS } from "@/lib/content";
import { buttonClass } from "./Button";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto max-w-[1600px]">
      <nav aria-label="Primary" className="glass pointer-events-auto relative rounded-[36px] px-4">
        <div className="flex h-16 items-center justify-between">
          <a href="#top" aria-label="CIPHER Protocol home">
            <Logo />
          </a>
          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold text-text/65 transition-colors hover:bg-text/10 hover:text-text"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/app" className={buttonClass("primary", "hidden h-9 px-3 sm:inline-flex")}>
              Open app
            </a>
            <button
              type="button"
              className="flex size-9 items-center justify-center rounded-full text-text/65 hover:bg-text/10 md:hidden"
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
          <ul id="mobile-nav" className="flex flex-col gap-1 pb-4 md:hidden">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-2xl px-3 py-2 text-base font-semibold text-text/80 hover:bg-text/10"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </header>
  );
}
