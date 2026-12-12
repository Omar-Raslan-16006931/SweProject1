"use client";

import { ArrowRight, BedDouble, Plane } from "lucide-react";
import Link from "next/link";
import { HotelStars, RatingText } from "@/components/hotels/HotelStars";
import { formatMoney } from "@/lib/format";
import { useApi } from "@/lib/use-api";

interface Endpoint { airport: string; cityId: string; localTime: string }
interface UpcomingFlight {
  id: string;
  flightNumber: string;
  airline: { name: string; code: string } | null;
  departure: Endpoint;
  arrival: Endpoint;
  durationMinutes: number;
  cabins: { class: string; price: number; seatsRemaining: number }[];
}
interface FeaturedHotel {
  id: string;
  name: string;
  cityId: string;
  photos: { url: string }[];
  starClass: number | null;
  averageRating: number | null;
  ratingsCount: number;
  priceFrom: number | null;
  currency: string;
}

const city = (id: string) => id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const time = (iso: string) => iso.slice(11, 16);
const hours = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;

function Heading({ title, href, cta }: { title: string; href?: string; cta?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="text-[20px] font-medium tracking-[-0.01em]">{title}</h2>
      {href && cta && (
        <Link href={href} className="group inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          {cta}
          <ArrowRight size={14} strokeWidth={1.75} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-40 animate-pulse rounded-2xl border border-line bg-surface" />)}
    </div>
  );
}

/** Next scheduled flights with seats left. Each card opens the flight search for that route and day. */
export function RecommendedFlights({ title = "Recommended flights", limit = 6, cta }: { title?: string; limit?: number; cta?: boolean }) {
  const { data, loading, error } = useApi<UpcomingFlight[]>("/flights/upcoming", { limit });
  if (error || (!loading && !data?.length)) return null;
  return (
    <section>
      <Heading title={title} href={cta ? "/flights" : undefined} cta="Search all flights" />
      {loading && !data ? <SkeletonGrid /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data!.map((f) => {
            const cheapest = [...f.cabins].filter((c) => c.seatsRemaining > 0).sort((a, b) => a.price - b.price)[0];
            const href = `/flights?from=${f.departure.airport}&to=${f.arrival.airport}&date=${f.departure.localTime.slice(0, 10)}&adults=1`;
            return (
              <Link key={f.id} href={href} className="group rounded-2xl border border-line bg-surface p-5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/20">
                <div className="flex items-center justify-between text-sm text-ink-2">
                  <span className="inline-flex items-center gap-1.5"><Plane size={15} strokeWidth={1.5} className="text-muted" />{f.airline?.name ?? "Airline"}</span>
                  <span className="font-mono text-xs text-muted">{f.flightNumber}</span>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <div>
                    <p className="font-mono text-[22px] leading-none font-medium">{f.departure.airport}</p>
                    <p className="mt-1 text-xs text-muted">{city(f.departure.cityId)}</p>
                  </div>
                  <div className="flex flex-1 items-center gap-2 text-xs text-muted">
                    <span className="h-px flex-1 bg-line" />{hours(f.durationMinutes)}<span className="h-px flex-1 bg-line" />
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[22px] leading-none font-medium">{f.arrival.airport}</p>
                    <p className="mt-1 text-xs text-muted">{city(f.arrival.cityId)}</p>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-line pt-3 text-sm">
                  <span className="text-ink-2">{day(f.departure.localTime)} · <span className="font-mono">{time(f.departure.localTime)}</span></span>
                  {cheapest && <span className="text-right"><span className="text-xs text-muted">from </span><span className="font-mono font-medium tabular-nums">{formatMoney(cheapest.price)}</span></span>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Best-rated hotels with their cheapest room. Each card opens the hotel page. */
export function RecommendedHotels({ title = "Recommended hotels", limit = 6, cta }: { title?: string; limit?: number; cta?: boolean }) {
  const { data, loading, error } = useApi<FeaturedHotel[]>("/hotels/featured", { limit });
  if (error || (!loading && !data?.length)) return null;
  return (
    <section>
      <Heading title={title} href={cta ? "/hotels" : undefined} cta="Search all hotels" />
      {loading && !data ? <SkeletonGrid /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data!.map((h) => (
            <Link key={h.id} href={`/hotels/${h.id}`} className="group overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/20">
              <div className="aspect-[16/9] bg-raised">
                {h.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.photos[0].url} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted"><BedDouble size={28} strokeWidth={1.25} /></div>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{h.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{city(h.cityId)}</p>
                  </div>
                  <HotelStars value={h.starClass} />
                </div>
                <div className="mt-3 flex items-end justify-between text-sm">
                  <RatingText rating={h.averageRating} count={h.ratingsCount} />
                  {h.priceFrom !== null && (
                    <span className="text-right"><span className="text-xs text-muted">from </span><span className="font-mono font-medium tabular-nums">{formatMoney(h.priceFrom, h.currency)}</span><span className="text-xs text-muted"> / night</span></span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
