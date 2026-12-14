import { cn } from "@/lib/cn";

type Variant = "primary" | "ghost";

const base =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[20px] px-4 text-sm font-semibold transition-[transform,background-color,color] duration-200 ease-out active:scale-[0.96]";

const variants: Record<Variant, string> = {
  primary: "bg-text text-bg hover:bg-muted",
  ghost: "text-text/70 hover:bg-text/10 hover:text-text",
};

export function buttonClass(variant: Variant = "primary", className?: string): string {
  return cn(base, variants[variant], className);
}
