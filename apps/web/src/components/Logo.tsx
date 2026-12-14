/**
 * CIPHER mark ("Fingerprint C", chosen 2026-12-14): five concentric C-arcs around a dot — an
 * identity that is never fully revealed. 100-unit grid, round-capped strokes in currentColor.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="5 5 90 90" aria-hidden="true" className={className}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinecap="round"
        d="M54.50 57.79A9 9 0 1 1 54.50 42.21 M61.38 62.63A17 17 0 1 1 61.38 37.37 M69.15 66.07A25 25 0 1 1 69.70 34.61 M77.36 68.45A33 33 0 1 1 78.58 33.50 M85.51 70.50A41 41 0 1 1 87.16 32.67"
      />
      <circle cx="50" cy="50" r="3.5" fill="currentColor" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="size-7 text-accent" />
      <span className="font-mono text-base font-semibold tracking-[0.2em]">CIPHER</span>
    </span>
  );
}
