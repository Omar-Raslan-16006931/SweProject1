import Link from "next/link";

/** Wordmark plus a small route mark (two stops joined by an arc), the product's signature. */
export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-[17px] font-medium tracking-[-0.01em] text-ink">
      <svg width="22" height="14" viewBox="0 0 22 14" fill="none" aria-hidden="true">
        <path d="M3 11 C 7 2, 15 2, 19 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" className="text-muted" />
        <circle cx="3" cy="11" r="2" className="fill-ink" />
        <circle cx="19" cy="11" r="2" className="fill-brand-600" />
      </svg>
      Travel Platform
    </Link>
  );
}
