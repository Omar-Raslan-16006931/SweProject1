import Link from "next/link";
import { Container } from "@/components/layout/Container";

/** Shown for any URL that has no page. */
export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col items-start justify-center py-24">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-3 text-[36px] leading-[1.1] font-medium tracking-[-0.02em]">This page does not exist</h1>
      <p className="mt-3 max-w-md text-[15px] text-ink-2">The link may be old, or the page may have moved</p>
      <div className="mt-8 flex flex-wrap gap-6">
        <Link href="/" className="inline-flex h-11 items-center rounded-[10px] bg-brand-600 px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-700">
          Go to home
        </Link>
        <Link href="/flights" className="inline-flex h-11 items-center text-[15px] text-ink-2 transition-colors hover:text-ink">
          Search flights
        </Link>
      </div>
    </Container>
  );
}
