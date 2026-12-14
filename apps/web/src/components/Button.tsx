import { cn } from "@/lib/cn";

type Variant = "primary" | "ghost" | "outline";

const base =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-mono text-xs font-semibold tracking-wider uppercase transition-[background-color,color,box-shadow] duration-200 ease-out";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-bg shadow-[0_0_24px_-6px_var(--glow)] hover:shadow-[0_0_32px_-4px_var(--glow)]",
  outline:
    "text-text shadow-[inset_0_0_0_1px_var(--color-border-strong)] hover:shadow-[inset_0_0_0_1px_var(--color-accent)] hover:text-accent",
  ghost: "text-muted hover:bg-text/5 hover:text-text",
};

export function buttonClass(variant: Variant = "primary", className?: string): string {
  return cn(base, variants[variant], className);
}
