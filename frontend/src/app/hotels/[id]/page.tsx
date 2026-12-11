"use client";

import { FavouriteButton } from "@/components/favourites/FavouriteButton";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, BedDouble, Check, Clock, ReceiptText, Users } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Counter } from "@/components/flights/Counter";
import { HotelStars, RatingText } from "@/components/hotels/HotelStars";
import { Container } from "@/components/layout/Container";
import { FadeIn, Stagger } from "@/components/motion";
import { Alert, Button, Card, EmptyState, ErrorState, Input, Pagination, Select, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { tiersText } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import { isoDay, nightsBetween, type FreeRoom, type Hotel } from "@/lib/hotels";
import { softSpring } from "@/lib/motion";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Selection {
  room: FreeRoom;
  adults: number;
  childrenAges: number[];
}

type Available = Omit<Paginated<FreeRoom>, "items"> & { rooms: FreeRoom[]; nights: number; message?: string };

/** HTL-14, HTL-15, HTL-16, HTL-17, GEN-06: hotel details, rooms free for the stay, guests per room, then a 10-minute hold. */
function HotelDetails() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  const [checkIn, setCheckIn] = useState(params.get("checkIn") ?? "");
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? "");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Selection[]>([]);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);

  const { data: hotel, loading, error: loadError, reload } = useApi<Hotel>(`/hotels/${id}`);
  const validStay = nightsBetween(checkIn, checkOut) >= 1;
  const { data: avail, loading: loadingRooms, error: roomsError } = useApi<Available>(validStay ? `/hotels/${id}/rooms/available` : null, { checkIn, checkOut, page });

  const changeDates = (ci: string, co: string) => {
    setCheckIn(ci);
    setCheckOut(co);
    setSelected([]);
    setPage(1);
    const q = new URLSearchParams(params.toString());
    q.set("checkIn", ci);
    q.set("checkOut", co);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const toggle = (room: FreeRoom) => {
    setError(null);
    setSelected((s) => (s.some((x) => x.room.id === room.id) ? s.filter((x) => x.room.id !== room.id) : [...s, { room, adults: Math.min(2, room.maxOccupancy), childrenAges: [] }]));
  };
  const update = (roomId: string, patch: Partial<Selection>) => setSelected((s) => s.map((x) => (x.room.id === roomId ? { ...x, ...patch } : x)));

  const total = selected.reduce((sum, s) => sum + s.room.totalStayPrice, 0);

  const hold = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
    setError(null);
    setHolding(true);
    try {
      const res = await api.post<{ id: string }>("/hotel-bookings", {
        hotelId: id,
        checkIn,
        checkOut,
        rooms: selected.map((s) => ({ roomId: s.room.id, adults: s.adults, childrenAges: s.childrenAges })),
      });
      router.push(`/checkout/hotel/${res.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setHolding(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (loadError || !hotel) return <ErrorState message={loadError ?? "Hotel not found"} onRetry={reload} />;

  return (
    <div className="pb-28">
      <Link href="/hotels" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Hotels
      </Link>

      <FadeIn className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <HotelStars value={hotel.starClass} />
          <h1 className="mt-1 text-[32px] leading-tight font-medium tracking-[-0.02em]">{hotel.name}</h1>
          <p className="mt-1 text-[15px] text-ink-2">{hotel.address}</p>
        </div>
        <div className="flex items-center gap-4">
          <Link href={`/hotels/${id}/reviews`} className="text-sm text-ink-2 underline-offset-4 hover:underline">
            <RatingText rating={hotel.averageRating} count={hotel.ratingsCount} />
          </Link>
          <FavouriteButton type="hotel" targetId={id} />
        </div>
      </FadeIn>

      {/* Photos */}
      {hotel.photos.length > 0 ? (
        <div className="mt-6 grid gap-3">
          <div className="relative aspect-[21/9] overflow-hidden rounded-2xl border border-line bg-raised">
            <AnimatePresence mode="wait">
              <motion.img key={hotel.photos[photo].id} src={hotel.photos[photo].url} alt={`${hotel.name} photo ${photo + 1}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={softSpring} className="absolute inset-0 h-full w-full object-cover" />
            </AnimatePresence>
          </div>
          {hotel.photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {hotel.photos.map((p, i) => (
                <button key={p.id} onClick={() => setPhoto(i)} aria-label={`Show photo ${i + 1}`} className={cn("h-16 w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition-colors", i === photo ? "border-brand-600" : "border-transparent opacity-70 hover:opacity-100")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <section className="rounded-2xl border border-line bg-surface p-6 md:col-span-2">
          {hotel.description && <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-2">{hotel.description}</p>}
          {hotel.amenities.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2">
              {hotel.amenities.map((a) => (
                <li key={a} className="flex items-center gap-1.5"><Check size={14} strokeWidth={1.5} className="text-muted" />{a}</li>
              ))}
            </ul>
          )}
        </section>
        <section className="grid gap-3 rounded-2xl border border-line bg-surface p-6 text-sm text-ink-2">
          <p className="flex items-center gap-2"><Clock size={16} strokeWidth={1.5} className="text-muted" />Check-in from {hotel.checkInTime} · out by {hotel.checkOutTime}</p>
          <p className="flex items-start gap-2"><ReceiptText size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-muted" />{tiersText(hotel.cancellationPolicy)}</p>
        </section>
      </div>

      {/* Rooms */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-lg font-medium">Rooms</h2>
          <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:w-auto">
            <Input type="date" aria-label="Check-in" className="sm:w-40" min={isoDay()} value={checkIn} onChange={(e) => changeDates(e.target.value, checkOut)} />
            <span className="shrink-0 text-muted">to</span>
            <Input type="date" aria-label="Check-out" className="sm:w-40" min={checkIn || isoDay(1)} value={checkOut} onChange={(e) => changeDates(checkIn, e.target.value)} />
          </div>
        </div>

        {!hotel.active ? (
          <div className="mt-4"><Alert>This hotel is not accepting bookings right now</Alert></div>
        ) : !validStay ? (
          <EmptyState icon={<BedDouble size={24} strokeWidth={1.5} />} title="Pick your dates" message="Choose check-in and check-out to see which rooms are free" />
        ) : loadingRooms && !avail ? (
          <Spinner />
        ) : roomsError ? (
          <div className="mt-4"><Alert>{roomsError}</Alert></div>
        ) : !avail?.rooms.length ? (
          <EmptyState title="No rooms free for these dates" message="Try other dates" />
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              {avail.nights} {avail.nights === 1 ? "night" : "nights"} · pick one or more rooms
            </p>
            <Stagger className="mt-4 grid gap-3">
              {avail.rooms.map((r) => {
                const sel = selected.find((s) => s.room.id === r.id);
                return (
                  <Card key={r.id} className={cn("p-5 transition-colors", sel && "border-brand-600")}>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-40 flex-1">
                        <p className="text-[15px] font-medium">
                          {r.type} <span className="font-mono text-xs text-muted">#{r.number}</span>
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-2">
                          <Users size={14} strokeWidth={1.5} className="text-muted" />
                          Up to {r.maxOccupancy} · {r.beds} {r.beds === 1 ? "bed" : "beds"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[15px] font-medium tabular-nums">{formatMoney(r.totalStayPrice)}</p>
                        <p className="text-xs text-muted">{formatMoney(r.pricePerNight)} per night</p>
                      </div>
                      <Button variant={sel ? "primary" : "secondary"} size="sm" onClick={() => toggle(r)} aria-pressed={!!sel}>
                        {sel ? "Selected" : "Select"}
                      </Button>
                    </div>

                    <AnimatePresence initial={false}>
                      {sel && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={softSpring} className="overflow-hidden">
                          <div className="mt-4 grid gap-1 border-t border-line pt-3 sm:grid-cols-2 sm:gap-6">
                            <Counter label="Adults" hint={`Room fits ${r.maxOccupancy}`} value={sel.adults} min={1} max={r.maxOccupancy - sel.childrenAges.length} onChange={(v) => update(r.id, { adults: v })} />
                            <Counter label="Children" hint="Under 18" value={sel.childrenAges.length} min={0} max={r.maxOccupancy - sel.adults} onChange={(v) => update(r.id, { childrenAges: v > sel.childrenAges.length ? [...sel.childrenAges, 8] : sel.childrenAges.slice(0, v) })} />
                          </div>
                          {sel.childrenAges.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span className="text-sm text-ink-2">Ages</span>
                              {sel.childrenAges.map((age, i) => (
                                <div key={i} className="w-20">
                                  <Select aria-label={`Child ${i + 1} age`} className="h-9" value={age} onChange={(e) => update(r.id, { childrenAges: sel.childrenAges.map((a, j) => (j === i ? Number(e.target.value) : a)) })}>
                                    {Array.from({ length: 18 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                                  </Select>
                                </div>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                );
              })}
            </Stagger>
            <Pagination page={avail.page} totalPages={avail.totalPages} onChange={setPage} />
          </>
        )}
      </section>

      {/* Selection bar */}
      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={softSpring} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md">
            <Container className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 py-3">
              <div className="text-sm">
                <p className="text-ink-2">
                  {selected.length} {selected.length === 1 ? "room" : "rooms"} · {selected.reduce((s, x) => s + x.adults + x.childrenAges.length, 0)} guests · {avail?.nights} nights
                </p>
                <p className="font-mono font-medium tabular-nums">{formatMoney(total)}</p>
              </div>
              <div className="flex items-center gap-3">
                {error && <span className="max-w-xs text-sm text-danger">{error}</span>}
                <Button loading={holding} onClick={hold}>{user ? "Hold rooms and pay" : "Log in to book"}</Button>
              </div>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function HotelPage() {
  return (
    <Container className="py-12">
      <Suspense fallback={<Spinner />}>
        <HotelDetails />
      </Suspense>
    </Container>
  );
}
