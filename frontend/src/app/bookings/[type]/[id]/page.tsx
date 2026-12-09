"use client";

import { ArrowLeft, Download, Star } from "lucide-react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useState } from "react";
import { HoldTimer } from "@/components/checkout/HoldTimer";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn } from "@/components/motion";
import { Alert, Badge, Button, ButtonLink, ErrorState, Modal, Spinner, statusTone, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { clock, localDay, tiersText, type CancellationTier } from "@/lib/flights";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { useApi } from "@/lib/use-api";

type Kind = "flight" | "hotel";

interface Payment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  createdAt?: string;
}

interface Refund {
  id: string;
  amount: number;
  percent: number;
  currency: string;
  status: string;
  reason?: string;
  createdAt: string;
}

interface Booking {
  id: string;
  reference: string | null;
  status: string;
  total: number;
  currency: string;
  holdExpiresAt: string | null;
  createdAt?: string;
  payment: Payment | null;
  refund: Refund | null;
  // flight
  tripType?: string;
  segments?: { id: string; direction: string; flightNumber: string; airline?: { name: string } | null; departureAirport: string; arrivalAirport: string; departureLocalTime: string; arrivalLocalTime: string; cabinClass: string; seats: number; fare?: number; baggageFee?: number }[];
  passengers?: { id: string; fullName: string; type: string; passportNumber?: string; extraBags?: { weightKg: number }[] }[];
  // hotel
  hotel?: { id: string; name: string } | null;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  rooms?: { roomId: string; number: string; type: string; adults: number; childrenAges: number[]; subtotal: number }[];
}

interface Preview {
  total: number;
  currency: string;
  refundPercent: number;
  refundAmount: number;
  daysBeforeDeparture?: number;
  daysBeforeCheckIn?: number;
  cancellationPolicy: CancellationTier[];
}

const endpoint = (kind: Kind, id: string) => (kind === "flight" ? `/flight-bookings/${id}` : `/hotel-bookings/${id}`);

/** FLT-25, FLT-26, HTL-20, HTL-21, PAY-03: booking details, payment and refund status, cancellation with a refund preview. */
function BookingDetails({ kind, id }: { kind: Kind; id: string }) {
  const toast = useToast();
  const { data: b, setData, loading, error, reload } = useApi<Booking>(endpoint(kind, id));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const openCancel = async () => {
    setOpening(true);
    setPreviewError(null);
    try {
      setPreview(await api.get<Preview>(`${endpoint(kind, id)}/cancellation-preview`));
    } catch (err) {
      setPreviewError(errorMessage(err));
    } finally {
      setOpening(false);
    }
  };

  const cancel = async () => {
    setCancelling(true);
    try {
      const res = await api.post<{ booking?: Booking; reservation?: Booking }>(`${endpoint(kind, id)}/cancel`);
      const updated = res.booking ?? res.reservation;
      if (updated) setData(updated);
      else await reload();
      setPreview(null);
      toast(preview && preview.refundAmount > 0 ? `Cancelled. Refund of ${formatMoney(preview.refundAmount, preview.currency)} is on its way` : "Booking cancelled");
    } catch (err) {
      setPreview(null);
      setPreviewError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !b) return <ErrorState message={error ?? "Booking not found"} onRetry={reload} />;

  const canCancel = b.status === "Confirmed";
  const days = preview?.daysBeforeDeparture ?? preview?.daysBeforeCheckIn;

  return (
    <FadeIn className="max-w-3xl">
      <Link href={`/bookings?type=${kind}`} className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        My bookings
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(b.status)}>{b.status}</Badge>
            {b.reference && <span className="font-mono text-sm text-ink-2">{b.reference}</span>}
          </div>
          <h1 className="mt-3 text-[28px] leading-tight font-medium tracking-[-0.01em]">
            {kind === "flight" ? b.segments?.map((s) => `${s.departureAirport} → ${s.arrivalAirport}`).join(", ") : b.hotel?.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {b.status === "Pending Payment" && <ButtonLink href={`/checkout/${kind}/${id}`}>Finish payment</ButtonLink>}
          {kind === "flight" && (b.status === "Confirmed" || b.status === "Completed") && (
            <a href={`/api/flight-bookings/${id}/e-ticket`} className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line bg-surface px-5 text-[15px] font-medium text-ink transition-colors hover:bg-raised">
              <Download size={16} strokeWidth={1.5} className="text-muted" />
              E-ticket
            </a>
          )}
          {kind === "hotel" && b.status === "Completed" && (
            <ButtonLink href={`/hotel-bookings/${id}/review`} variant="secondary" icon={<Star size={16} strokeWidth={1.5} />}>Review stay</ButtonLink>
          )}
        </div>
      </div>

      {b.status === "Pending Payment" && b.holdExpiresAt && (
        <div className="mt-4"><HoldTimer expiresAt={b.holdExpiresAt} onExpire={reload} /></div>
      )}
      {previewError && <div className="mt-4"><Alert>{previewError}</Alert></div>}

      {/* Trip */}
      <section className="mt-8 rounded-2xl border border-line bg-surface">
        {b.segments?.map((s) => (
          <div key={s.id} className="border-b border-line p-6 last:border-0">
            <p className="text-xs text-muted">
              {s.direction === "return" ? "Return" : "Outbound"} · {s.airline?.name ? `${s.airline.name} · ` : ""}<span className="font-mono">{s.flightNumber}</span> · {s.cabinClass} · {s.seats} {s.seats === 1 ? "seat" : "seats"}
            </p>
            <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-4 font-mono">
              <div>
                <p className="text-xl font-medium">{s.departureAirport}</p>
                <p className="text-sm text-ink-2 tabular-nums">{clock(s.departureLocalTime)} · {localDay(s.departureLocalTime)}</p>
              </div>
              <span className="h-px bg-ink/15" />
              <div className="text-right">
                <p className="text-xl font-medium">{s.arrivalAirport}</p>
                <p className="text-sm text-ink-2 tabular-nums">{clock(s.arrivalLocalTime)} · {localDay(s.arrivalLocalTime)}</p>
              </div>
            </div>
          </div>
        ))}
        {b.passengers && (
          <div className="border-t border-line p-6">
            <p className="text-sm font-medium">Passengers</p>
            <ul className="mt-2 grid gap-1 text-sm text-ink-2">
              {b.passengers.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2">
                  <span>{p.fullName} <span className="text-muted">· {p.type}</span></span>
                  {!!p.extraBags?.length && <span className="text-muted">{p.extraBags.length} extra {p.extraBags.length === 1 ? "bag" : "bags"}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {b.hotel && (
          <div className="p-6">
            <p className="text-[15px] text-ink-2">
              {formatDate(b.checkIn)} to {formatDate(b.checkOut)} · {b.nights} {b.nights === 1 ? "night" : "nights"}
            </p>
            <ul className="mt-3 divide-y divide-line text-sm">
              {b.rooms?.map((r) => (
                <li key={r.roomId} className="flex justify-between gap-4 py-2">
                  <span>
                    {r.type} <span className="font-mono text-xs text-muted">#{r.number}</span>
                    <span className="text-ink-2"> · {r.adults} {r.adults === 1 ? "adult" : "adults"}{r.childrenAges.length ? `, ${r.childrenAges.length} ${r.childrenAges.length === 1 ? "child" : "children"}` : ""}</span>
                  </span>
                  <span className="font-mono tabular-nums">{formatMoney(r.subtotal, b.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Money */}
      <section className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <p className="text-sm text-ink-2">Total</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums">{formatMoney(b.total, b.currency)}</p>
          <p className="mt-3 text-sm text-ink-2">
            Payment: {b.payment ? <Badge tone={statusTone(b.payment.status)}>{b.payment.status}</Badge> : <span className="text-muted">not started</span>}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6">
          <p className="text-sm text-ink-2">Refund</p>
          {b.refund ? (
            <>
              <p className="mt-1 font-mono text-2xl font-medium tabular-nums">{formatMoney(b.refund.amount, b.refund.currency)}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                {b.refund.percent}% · <Badge tone={statusTone(b.refund.status)}>{b.refund.status}</Badge> <span className="text-muted">{formatDateTime(b.refund.createdAt)}</span>
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">No refund</p>
          )}
        </div>
      </section>

      {canCancel && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-6">
          <div>
            <p className="text-[15px] font-medium">Cancel {kind === "flight" ? "booking" : "reservation"}</p>
            <p className="mt-1 text-sm text-ink-2">See your refund before you confirm. Seats or rooms go back on sale</p>
          </div>
          <Button variant="secondary" className="text-danger" loading={opening} onClick={openCancel}>Cancel</Button>
        </section>
      )}

      <Modal open={!!preview} onClose={() => setPreview(null)} title={`Cancel ${kind === "flight" ? "this booking" : "this stay"}?`}>
        {preview && (
          <div className="grid gap-4 text-[15px]">
            <div className="rounded-xl bg-raised p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-ink-2">You get back</span>
                <span className="font-mono text-2xl font-medium tabular-nums">{formatMoney(preview.refundAmount, preview.currency)}</span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {preview.refundPercent}% of {formatMoney(preview.total, preview.currency)}
                {days !== undefined && ` · ${days} ${days === 1 ? "day" : "days"} before ${kind === "flight" ? "departure" : "check-in"}`}
              </p>
            </div>
            <p className="text-sm text-ink-2">Policy: {tiersText(preview.cancellationPolicy)}</p>
            <p className="text-sm text-muted">This cannot be undone</p>
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setPreview(null)}>Keep booking</Button>
              <Button variant="danger" loading={cancelling} onClick={cancel}>Cancel and refund</Button>
            </div>
          </div>
        )}
      </Modal>
    </FadeIn>
  );
}

export default function BookingPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  if (type !== "flight" && type !== "hotel") notFound();
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <BookingDetails kind={type} id={id} />
      </Container>
    </RequireAuth>
  );
}
