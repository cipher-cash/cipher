/** CIPHER mark: an open ring (the commitment) around a solid core (the secret), cut by a key slot. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className} fill="none">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor" />
      <path
        d="M21.5 10.2A8 8 0 1 0 21.5 21.8"
        stroke="var(--color-bg)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="3" fill="var(--color-accent)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark className="size-8 text-text" />
      <span className="font-display text-lg font-bold tracking-tight">CIPHER</span>
    </span>
  );
}
