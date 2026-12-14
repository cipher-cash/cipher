/**
 * CIPHER mark ("Keyhole", markfolio concept 3): a solid disc with a keyhole cut from it — privacy
 * that only the key holder opens. Built on a 100-unit grid; fills only, so it follows currentColor.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="10 10 80 80" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M50 10A40 40 0 1 1 50 90A40 40 0 1 1 50 10Z M40 30H60V50H55V70H45V50H40Z"
      />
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
