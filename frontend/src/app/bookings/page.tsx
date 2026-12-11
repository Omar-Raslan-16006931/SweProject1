"use client";

import { BedDouble, ChevronRight, Plane } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { HoldTimer } from "@/components/checkout/HoldTimer";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Stagger } from "@/components/motion";
import { Badge, ButtonLink, Card, EmptyState, ErrorState, PageHeader, Pagination, Spinner, statusTone, Tabs } from "@/components/ui";
import { clock, localDay } from "@/lib/flights";
import { formatDate, formatMoney } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

type Kind = "flight" | "hotel";
type Group = "upcoming" | "past" | "cancelled";

interface FlightItem {
  id: string;
  reference: string | null;
  status: string;
  tripType: string;
  flight: string;
  date: string;
  passengers: number;
  cabin: string;
  total: number;
  currency: string;
  holdExpiresAt: string | null;
}

interface HotelItem {
  id: string;
  reference: string | null;
  status: string;
  hotel: string;
  rooms: string[];
  checkIn: string;
  checkOut: string;
  guests: { adults: number; children: number };
  total: number;
  currency: string;
  holdExpiresAt: string | null;
}

type List<T> = Paginated<T> & { counts: Record<Group, number> };

/** FLT-25, HTL-20: my flight and hotel bookings grouped as upcoming, past and cancelled. */
function MyBookings() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const kind = (params.get("type") as Kind) || "flight";
  const group = (params.get("group") as Group) || "upcoming";
  const [page, setPage] = useState(1);

  const { data, loading, error, reload } = useApi<List<FlightItem | HotelItem>>(kind === "flight" ? "/flight-bookings" : "/hotel-bookings", { group, page });

  const go = (next: { type?: Kind; group?: Group }) => {
    const q = new URLSearchParams({ type: next.type ?? kind, group: next.group ?? group });
    setPage(1);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const counts = data?.counts;
  const label = (g: Group, text: string) => (counts ? `${text} ${counts[g]}` : text);

  return (
    <>
      <PageHeader title="My bookings" subtitle="Your flights and hotel stays, with payment and refund status" />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={kind} onChange={(v) => go({ type: v, group: "upcoming" })} options={[{ value: "flight", label: "Flights" }, { value: "hotel", label: "Hotels" }]} />
        <Tabs
          value={group}
          onChange={(v) => go({ group: v })}
          options={[
            { value: "upcoming", label: label("upcoming", "Upcoming") },
            { value: "past", label: label("past", "Past") },
            { value: "cancelled", label: label("cancelled", "Cancelled") },
          ]}
        />
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={kind === "flight" ? <Plane size={24} strokeWidth={1.5} /> : <BedDouble size={24} strokeWidth={1.5} />}
          title={group === "upcoming" ? "Nothing coming up" : group === "past" ? "No past trips yet" : "No cancelled bookings"}
          message={group === "upcoming" ? "Book a flight or a hotel and it will show up here" : undefined}
          action={group === "upcoming" ? <ButtonLink href={kind === "flight" ? "/flights" : "/hotels"}>{kind === "flight" ? "Search flights" : "Search hotels"}</ButtonLink> : undefined}
        />
      ) : (
        <>
          <Stagger className="grid gap-3">
            {data.items.map((b) => (
              <Card key={b.id} hover className="relative p-5">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="min-w-48 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                      {b.reference && <span className="font-mono text-xs text-muted">{b.reference}</span>}
                    </div>
                    {"flight" in b ? (
                      <>
                        <Link href={`/bookings/flight/${b.id}`} className="mt-2 block font-mono text-[15px] font-medium after:absolute after:inset-0">{b.flight}</Link>
                        <p className="mt-1 text-sm text-ink-2">
                          {localDay(b.date)} · {clock(b.date)} · {b.cabin} · {b.passengers} {b.passengers === 1 ? "passenger" : "passengers"}
                        </p>
                      </>
                    ) : (
                      <>
                        <Link href={`/bookings/hotel/${b.id}`} className="mt-2 block text-[15px] font-medium after:absolute after:inset-0">{b.hotel}</Link>
                        <p className="mt-1 text-sm text-ink-2">
                          {formatDate(b.checkIn)} to {formatDate(b.checkOut)} · rooms {b.rooms.join(", ")} · {b.guests.adults + b.guests.children} guests
                        </p>
                      </>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[15px] font-medium tabular-nums">{formatMoney(b.total, b.currency)}</p>
                    {b.status === "Pending Payment" && b.holdExpiresAt && (
                      <div className="relative z-10 mt-1 flex items-center justify-end gap-3">
                        <HoldTimer expiresAt={b.holdExpiresAt} onExpire={reload} />
                        <Link href={`/checkout/${kind}/${b.id}`} className="text-sm text-brand-700 underline-offset-4 hover:underline">Pay</Link>
                      </div>
                    )}
                  </div>
                  <ChevronRight size={16} strokeWidth={1.5} className="text-muted" />
                </div>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default function BookingsPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <Suspense fallback={<Spinner />}>
          <MyBookings />
        </Suspense>
      </Container>
    </RequireAuth>
  );
}

