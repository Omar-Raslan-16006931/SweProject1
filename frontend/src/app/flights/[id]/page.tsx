"use client";

import { ArrowLeft, Briefcase, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RouteHeader } from "@/components/flights/RouteHeader";
import { Container } from "@/components/layout/Container";
import { FadeIn } from "@/components/motion";
import { Alert, ButtonLink, ErrorState, Spinner } from "@/components/ui";
import { readCounts, tierLabel, type FlightDetails } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import { useApi } from "@/lib/use-api";

/** FLT-17, GEN-06: flight details with local times, cabins, seats left, baggage and cancellation policy. */
function FlightDetailsView() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const counts = readCounts(params);
  const { data: f, loading, error, reload } = useApi<FlightDetails>(`/flights/${id}`);

  if (loading) return <Spinner className="py-32" />;
  if (error || !f) return <ErrorState message={error ?? "Flight not found"} onRetry={reload} />;

  const bookHref = (cabin: string) =>
    `/flights/book?${new URLSearchParams({ out: f.id, outCabin: cabin, adults: String(counts.adults), children: String(counts.children), infants: String(counts.infants) })}`;

  return (
    <FadeIn className="max-w-3xl">
      <Link href="/flights" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Flights
      </Link>
      <p className="mt-6 text-sm text-muted">
        {f.airline?.name} · <span className="font-mono">{f.flightNumber}</span> · {f.status}
      </p>
      <div className="mt-4 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <RouteHeader from={f.departure.airport} to={f.arrival.airport} fromName={f.departure.name} toName={f.arrival.name} depLocal={f.departure.localTime} arrLocal={f.arrival.localTime} minutes={f.durationMinutes} />
        <p className="mt-6 text-xs text-muted">All times are local to each airport</p>
      </div>

      {!f.bookable && <div className="mt-4"><Alert>This flight can no longer be booked</Alert></div>}

      <h2 className="mt-10 text-lg font-medium">Cabins</h2>
      <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
        {f.cabins.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
            <div className="min-w-36 flex-1">
              <p className="text-[15px] font-medium">{c.class}</p>
              <p className="text-sm text-ink-2">
                {c.freeBags} free {c.freeBags === 1 ? "bag" : "bags"} up to {c.maxBagWeightKg} kg · {c.seatsRemaining} of {c.seats} seats left
              </p>
            </div>
            <p className="font-mono text-[15px] font-medium tabular-nums">
              {formatMoney(c.price)} <span className="text-xs font-normal text-muted">per seat</span>
            </p>
            {f.bookable && c.seatsRemaining > 0 && <ButtonLink href={bookHref(c.class)} size="sm" variant="secondary">Select</ButtonLink>}
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="flex items-center gap-2 text-[15px] font-medium"><Briefcase size={16} strokeWidth={1.5} className="text-muted" />Extra baggage</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            {f.baggagePolicy?.extraBagPrice
              ? `${formatMoney(f.baggagePolicy.extraBagPrice)} per extra bag, up to ${f.baggagePolicy.maxExtraBags} per passenger. Each bag follows the cabin weight limit`
              : "This airline does not sell extra bags"}
          </p>
        </section>
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="flex items-center gap-2 text-[15px] font-medium"><ReceiptText size={16} strokeWidth={1.5} className="text-muted" />Cancellation</h2>
          {f.cancellationPolicy.length ? (
            <ul className="mt-2 grid gap-1 text-sm text-ink-2">
              {f.cancellationPolicy.map((t, i, all) => <li key={t.daysBefore}>{tierLabel(t, i, all)}</li>)}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-2">No refund on cancellation</p>
          )}
        </section>
      </div>
    </FadeIn>
  );
}

export default function FlightPage() {
  return (
    <Container className="py-12">
      <Suspense fallback={<Spinner />}>
        <FlightDetailsView />
      </Suspense>
    </Container>
  );
}
