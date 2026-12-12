"use client";

import { BedDouble, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { HotelStars, RatingText } from "@/components/hotels/HotelStars";
import { RecommendedHotels } from "@/components/home/Recommended";
import { Container } from "@/components/layout/Container";
import { Stagger } from "@/components/motion";
import { Alert, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, Select, Spinner } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { isoDay, nightsBetween, type City, type HotelResult } from "@/lib/hotels";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

/** HTL-11, HTL-12: search hotels by city and dates, filter by price and rating, sort. */
function HotelSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: cities } = useApi<City[]>("/cities");

  const [cityId, setCityId] = useState(params.get("cityId") ?? "");
  const [checkIn, setCheckIn] = useState(params.get("checkIn") ?? "");
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? "");
  const [guests, setGuests] = useState(params.get("guests") ?? "2");
  const [rooms, setRooms] = useState(params.get("rooms") ?? "1");
  const [formError, setFormError] = useState<string | null>(null);

  const [minPrice, setMinPrice] = useState(params.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");
  const [page, setPage] = useState(1);

  const searched = params.get("cityId") && params.get("checkIn") && params.get("checkOut");
  const query = useMemo(() => {
    if (!searched) return null;
    const q: Record<string, string | number> = {};
    params.forEach((v, k) => (q[k] = v));
    return { ...q, page };
  }, [params, searched, page]);
  const { data, loading, error, reload } = useApi<Paginated<HotelResult> & { message?: string }>(query ? "/hotels/search" : null, query ?? undefined);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!cityId || !checkIn || !checkOut) return setFormError("Choose a city and your check-in and check-out dates");
    if (nightsBetween(checkIn, checkOut) < 1) return setFormError("Check-out must be at least one night after check-in");
    if (Number(guests) < Number(rooms)) return setFormError("Each room needs at least one guest");
    setFormError(null);
    setPage(1);
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries({ cityId, checkIn, checkOut, guests, rooms })) q.set(k, v);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const setFilter = (next: Record<string, string>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    setPage(1);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const sortValue = `${params.get("sortBy") ?? "price"}:${params.get("sortOrder") ?? "asc"}`;
  const detailsHref = (id: string) =>
    `/hotels/${id}?${new URLSearchParams({ checkIn: params.get("checkIn") ?? "", checkOut: params.get("checkOut") ?? "", guests: params.get("guests") ?? "2", rooms: params.get("rooms") ?? "1" })}`;

  return (
    <>
      <PageHeader title="Hotels" subtitle="Find rooms that are free for every night of your stay" />

      <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-5 sm:p-6" noValidate>
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_120px_120px_auto]">
          <Select aria-label="City" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            <option value="">Where to</option>
            {(cities ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}, {c.countryCode}
              </option>
            ))}
          </Select>
          <Input type="date" aria-label="Check-in" min={isoDay()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          <Input type="date" aria-label="Check-out" min={checkIn || isoDay(1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          <Select aria-label="Guests" value={guests} onChange={(e) => setGuests(e.target.value)}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? "guest" : "guests"}</option>
            ))}
          </Select>
          <Select aria-label="Rooms" value={rooms} onChange={(e) => setRooms(e.target.value)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? "room" : "rooms"}</option>
            ))}
          </Select>
          <Button type="submit" icon={<BedDouble size={16} strokeWidth={1.5} />}>Search</Button>
        </div>
        {formError && <div className="mt-4"><Alert>{formError}</Alert></div>}
      </form>

      {!searched ? (
        <div className="mt-12">
          <RecommendedHotels title="Recommended hotels" />
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[220px_1fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="flex items-center gap-2 text-sm font-medium"><SlidersHorizontal size={16} strokeWidth={1.5} className="text-muted" />Sort and filter</p>
            <div className="mt-4 grid gap-4">
              <Field label="Sort by">
                <Select value={sortValue} onChange={(e) => { const [sortBy, sortOrder] = e.target.value.split(":"); setFilter({ sortBy, sortOrder }); }}>
                  <option value="price:asc">Lowest price</option>
                  <option value="price:desc">Highest price</option>
                  <option value="rating:desc">Best rated</option>
                </Select>
              </Field>
              <Field label="Price per night (EGP)">
                <div className="grid grid-cols-2 gap-2">
                  <Input type="number" min={0} placeholder="Min" aria-label="Minimum price per night" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} onBlur={() => setFilter({ minPrice })} />
                  <Input type="number" min={0} placeholder="Max" aria-label="Maximum price per night" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} onBlur={() => setFilter({ maxPrice })} />
                </div>
              </Field>
              <Field label="Guest rating">
                <Select value={params.get("minRating") ?? ""} onChange={(e) => setFilter({ minRating: e.target.value })}>
                  <option value="">Any</option>
                  <option value="3">3+</option>
                  <option value="4">4+</option>
                  <option value="4.5">4.5+</option>
                </Select>
              </Field>
            </div>
          </aside>

          <div>
            {loading && !data ? (
              <Spinner />
            ) : error ? (
              <ErrorState message={error} onRetry={reload} />
            ) : !data?.items.length ? (
              <EmptyState title="No hotels found" message="Try other dates, fewer rooms or a wider price range" />
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">
                  {data.total} {data.total === 1 ? "hotel" : "hotels"} · {data.items[0].nights} {data.items[0].nights === 1 ? "night" : "nights"}
                </p>
                <Stagger className="grid gap-3">
                  {data.items.map((h) => (
                    <Card key={h.id} hover className="relative grid overflow-hidden sm:grid-cols-[220px_1fr]">
                      <div className="aspect-[16/10] bg-raised sm:aspect-auto">
                        {h.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={h.photo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full min-h-32 items-center justify-center text-muted">
                            <BedDouble size={24} strokeWidth={1.5} />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <HotelStars value={h.starClass} />
                          <Link href={detailsHref(h.id)} className="mt-1 block text-[17px] font-medium after:absolute after:inset-0">{h.name}</Link>
                          <p className="mt-1 text-sm text-ink-2">{h.address}</p>
                          <p className="mt-2 text-sm"><RatingText rating={h.averageRating} count={h.ratingsCount} /></p>
                          {h.amenities.length > 0 && <p className="mt-2 line-clamp-1 text-xs text-muted">{h.amenities.slice(0, 5).join(" · ")}</p>}
                        </div>
                        <div className="sm:text-right">
                          <p className="font-mono text-lg font-medium tabular-nums">{formatMoney(h.pricePerNight)}</p>
                          <p className="text-xs text-muted">per night · {h.freeRooms} {h.freeRooms === 1 ? "room" : "rooms"} free</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </Stagger>
                <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function HotelsPage() {
  return (
    <Container className="py-12">
      <Suspense fallback={<Spinner />}>
        <HotelSearch />
      </Suspense>
    </Container>
  );
}
