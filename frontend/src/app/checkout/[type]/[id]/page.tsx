"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, Download, TimerOff } from "lucide-react";
import Link from "next/link";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { HoldTimer } from "@/components/checkout/HoldTimer";
import { StripePayment } from "@/components/checkout/StripePayment";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn } from "@/components/motion";
import { Alert, Badge, Button, ButtonLink, Checkbox, ErrorState, Spinner, statusTone } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { clock, localDay, tiersText, type CancellationTier } from "@/lib/flights";
import { formatDate, formatMoney } from "@/lib/format";
import { softSpring } from "@/lib/motion";
import { useApi } from "@/lib/use-api";

type BookingType = "flight" | "hotel";

interface Booking {
  id: string;
  reference: string | null;
  status: string;
  total: number;
  currency: string;
  holdExpiresAt: string | null;
  policyAcceptance: { acceptedAt: string } | null;
  // flight
  segments?: { id: string; direction: string; flightNumber: string; departureAirport: string; arrivalAirport: string; departureLocalTime: string; arrivalLocalTime: string; cabinClass: string; seats: number }[];
  passengers?: { id: string; fullName: string; type: string }[];
  // hotel
  hotel?: { id: string; name: string } | null;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  rooms?: { number: string; type: string }[];
}

interface Policies {
  segments?: { direction: string; flightNumber: string; airline: { name: string } | null; cancellationPolicy: CancellationTier[]; baggagePolicy: { freeBags: number; maxBagWeightKg: number; extraBagPrice: number | null; maxExtraBags: number } }[];
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: CancellationTier[];
  hotel?: { name: string } | null;
  acceptedAt: string | null;
}

const endpoint = (type: BookingType, id: string) => (type === "flight" ? `/flight-bookings/${id}` : `/hotel-bookings/${id}`);

/** PAY-01, PAY-02, FLT-22, FLT-23, HTL-18: accept policies and pay a held booking within its 10-minute hold. */
function Checkout() {
  const { type, id } = useParams<{ type: BookingType; id: string }>();
  const params = useSearchParams();
  const { data: booking, setData: setBooking, loading, error, reload } = useApi<Booking>(endpoint(type, id));
  const { data: policies } = useApi<Policies>(booking?.status === "Pending Payment" ? `/bookings/${type}/${id}/policies` : null);

  const [agree, setAgree] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptedNow, setAcceptedNow] = useState(false);
  const [waiting, setWaiting] = useState(!!params.get("redirect_status")); // back from a 3-D Secure redirect
  const [slow, setSlow] = useState(false);
  const polling = useRef(false);

  const accepted = acceptedNow || !!booking?.policyAcceptance || !!policies?.acceptedAt;

  const accept = async () => {
    setAccepting(true);
    setAcceptError(null);
    try {
      await api.post(`/bookings/${type}/${id}/accept-policies`);
      setAcceptedNow(true);
    } catch (err) {
      setAcceptError(errorMessage(err));
    } finally {
      setAccepting(false);
    }
  };

  // After Stripe confirms the card, the backend confirms the booking when the webhook arrives. Poll until then.
  const waitForConfirmation = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    setWaiting(true);
    for (let i = 0; i < 30; i++) {
      try {
        const b = await api.get<Booking>(endpoint(type, id));
        if (b.status !== "Pending Payment") {
          setBooking(b);
          setWaiting(false);
          polling.current = false;
          return;
        }
      } catch {
        /* keep trying */
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    setSlow(true);
    polling.current = false;
  }, [type, id, setBooking]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resume waiting after a 3-D Secure redirect
    if (params.get("redirect_status") === "succeeded") void waitForConfirmation();
  }, [params, waitForConfirmation]);

  if (loading) return <Spinner className="py-32" />;
  if (error || !booking) return <ErrorState message={error ?? "Booking not found"} onRetry={reload} />;

  const returnUrl = typeof window !== "undefined" ? `${window.location.origin}/checkout/${type}/${id}` : "";
  const pending = booking.status === "Pending Payment";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        <AnimatePresence mode="wait">
          {booking.status === "Confirmed" || booking.status === "Completed" ? (
            <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={softSpring}>
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...softSpring, delay: 0.1 }} className="inline-flex text-success">
                <CircleCheck size={32} strokeWidth={1.5} />
              </motion.span>
              <h1 className="mt-4 text-[28px] leading-tight font-medium tracking-[-0.01em]">Booking confirmed</h1>
              <p className="mt-2 text-[15px] text-ink-2">
                Reference <span className="font-mono text-ink">{booking.reference}</span>. A confirmation is in your notifications
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {type === "flight" && (
                  <a href={`/api/flight-bookings/${id}/e-ticket`} className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-brand-600 px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-700">
                    <Download size={16} strokeWidth={1.5} />
                    Download e-ticket
                  </a>
                )}
                <ButtonLink href="/bookings" variant="secondary">My bookings</ButtonLink>
              </div>
            </motion.div>
          ) : !pending ? (
            <motion.div key="gone" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <TimerOff size={28} strokeWidth={1.5} className="text-muted" />
              <h1 className="mt-4 text-[28px] leading-tight font-medium tracking-[-0.01em]">
                {booking.status === "Expired" ? "This hold has expired" : `This booking is ${booking.status.toLowerCase()}`}
              </h1>
              <p className="mt-2 text-[15px] text-ink-2">The seats or rooms went back on sale. Search again to book</p>
              <div className="mt-8">
                <ButtonLink href={type === "flight" ? "/flights" : "/hotels"}>Search again</ButtonLink>
              </div>
            </motion.div>
          ) : waiting ? (
            <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">Confirming your booking</h1>
              <p className="mt-2 text-[15px] text-ink-2">Your payment went through. We are waiting for the confirmation from the payment provider</p>
              {slow ? (
                <div className="mt-6 grid gap-4">
                  <Alert tone="info">This is taking longer than usual. Your booking will be confirmed automatically, check My bookings in a minute</Alert>
                  <div><Button variant="secondary" onClick={() => { setSlow(false); void waitForConfirmation(); }}>Check again</Button></div>
                </div>
              ) : (
                <Spinner className="justify-start py-8" />
              )}
            </motion.div>
          ) : (
            <motion.div key="pay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">Checkout</h1>
                {booking.holdExpiresAt && <HoldTimer expiresAt={booking.holdExpiresAt} onExpire={reload} />}
              </div>

              {/* Step 1: policies */}
              <section className={cn("mt-8 rounded-2xl border bg-surface p-6", accepted ? "border-line" : "border-ink/15")}>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-muted">01</span>
                  <h2 className="text-[17px] font-medium">Policies</h2>
                  {accepted && <span className="ml-auto text-sm text-success">Accepted</span>}
                </div>
                {!policies ? (
                  <Spinner className="py-6" />
                ) : (
                  <div className="mt-4 grid gap-4 text-sm text-ink-2">
                    {policies.segments?.map((s) => (
                      <div key={s.direction}>
                        <p className="font-medium text-ink">
                          {s.airline?.name} <span className="font-mono text-xs text-muted">{s.flightNumber}</span>
                        </p>
                        <p className="mt-1">
                          {s.baggagePolicy.freeBags} free {s.baggagePolicy.freeBags === 1 ? "bag" : "bags"} up to {s.baggagePolicy.maxBagWeightKg} kg
                          {s.baggagePolicy.extraBagPrice ? `, extra bags ${formatMoney(s.baggagePolicy.extraBagPrice)} each (max ${s.baggagePolicy.maxExtraBags})` : ""}
                        </p>
                        <p className="mt-1">Cancellation: {tiersText(s.cancellationPolicy)}</p>
                      </div>
                    ))}
                    {policies.hotel && (
                      <div>
                        <p className="font-medium text-ink">{policies.hotel.name}</p>
                        <p className="mt-1">Check-in from {policies.checkInTime} · check-out by {policies.checkOutTime}</p>
                        <p className="mt-1">Cancellation: {tiersText(policies.cancellationPolicy ?? [])}</p>
                      </div>
                    )}
                    {!accepted && (
                      <div className="mt-2 grid gap-4 border-t border-line pt-4">
                        <Checkbox checked={agree} onChange={(e) => setAgree(e.target.checked)}>I have read and accept these policies</Checkbox>
                        {acceptError && <Alert>{acceptError}</Alert>}
                        <div>
                          <Button disabled={!agree} loading={accepting} onClick={accept}>Accept and continue</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Step 2: payment */}
              <section className={cn("mt-4 rounded-2xl border border-line bg-surface p-6", !accepted && "opacity-60")}>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-muted">02</span>
                  <h2 className="text-[17px] font-medium">Payment</h2>
                </div>
                <AnimatePresence>
                  {accepted ? (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="mt-5">
                      <StripePayment bookingType={type} bookingId={id} returnUrl={returnUrl} onPaid={waitForConfirmation} />
                    </motion.div>
                  ) : (
                    <p className="mt-2 text-sm text-ink-2">Accept the policies first</p>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{type === "flight" ? "Your flight" : "Your stay"}</p>
            <Badge tone={statusTone(booking.status)}>{booking.status}</Badge>
          </div>

          {booking.segments?.map((s) => (
            <div key={s.id} className="mt-4 border-t border-line pt-4">
              <p className="text-xs text-muted">
                {s.direction === "return" ? "Return" : "Outbound"} · <span className="font-mono">{s.flightNumber}</span> · {s.cabinClass}
              </p>
              <p className="mt-2 flex items-baseline justify-between font-mono">
                <span className="text-lg font-medium">{s.departureAirport}</span>
                <span className="text-xs text-muted">{localDay(s.departureLocalTime)}</span>
                <span className="text-lg font-medium">{s.arrivalAirport}</span>
              </p>
              <p className="flex justify-between font-mono text-sm text-ink-2 tabular-nums">
                <span>{clock(s.departureLocalTime)}</span>
                <span>{clock(s.arrivalLocalTime)}</span>
              </p>
            </div>
          ))}
          {booking.passengers && (
            <p className="mt-4 border-t border-line pt-4 text-sm text-ink-2">{booking.passengers.map((p) => p.fullName).join(", ")}</p>
          )}

          {booking.hotel && (
            <div className="mt-4 border-t border-line pt-4 text-sm">
              <p className="font-medium">{booking.hotel.name}</p>
              <p className="mt-1 text-ink-2">
                {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)} · {booking.nights} {booking.nights === 1 ? "night" : "nights"}
              </p>
              {booking.rooms && <p className="mt-1 text-ink-2">Rooms {booking.rooms.map((r) => r.number).join(", ")}</p>}
            </div>
          )}

          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-sm text-ink-2">Total</span>
            <span className="font-mono text-xl font-medium tabular-nums">{formatMoney(booking.total, booking.currency)}</span>
          </div>
          {booking.reference && <p className="mt-2 text-right font-mono text-xs text-muted">{booking.reference}</p>}
        </div>
        <p className="mt-3 px-1 text-xs text-muted">
          Need to change something? <Link href={type === "flight" ? "/flights" : "/hotels"} className="text-ink-2 underline-offset-4 hover:underline">Start a new search</Link>. Unpaid holds are released automatically
        </p>
      </aside>
    </div>
  );
}

export default function CheckoutPage() {
  const { type } = useParams<{ type: string }>();
  if (type !== "flight" && type !== "hotel") notFound();
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <Suspense fallback={<Spinner />}>
          <FadeIn>
            <Checkout />
          </FadeIn>
        </Suspense>
      </Container>
    </RequireAuth>
  );
}
