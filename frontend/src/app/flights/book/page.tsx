"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Luggage, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { RouteHeader } from "@/components/flights/RouteHeader";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Alert, Button, ButtonLink, EmptyState, ErrorState, Field, Input, Spinner } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { readCounts, type CabinClass, type FlightDetails } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import { softSpring } from "@/lib/motion";
import { useApi } from "@/lib/use-api";

type PassengerType = "adult" | "child" | "infant";
interface PassengerForm {
  type: PassengerType;
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  extraBags: { weightKg: string }[];
}

interface Summary {
  segments: { direction: string; flightNumber: string; cabinClass: string; seats: number; fare: number; baggageFee: number; departureAirport: string; arrivalAirport: string }[];
  fareTotal: number;
  baggageTotal: number;
  total: number;
  currency: string;
}

const TYPE_LABEL: Record<PassengerType, string> = { adult: "Adult", child: "Child, 2 to 11", infant: "Infant, under 2" };

/** FLT-19, FLT-21, FLT-22, FLT-12 b: passenger details, extra bags, price summary, then a 10-minute seat hold. */
function BookFlight() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const counts = readCounts(params);
  const outId = params.get("out");
  const outCabin = params.get("outCabin") as CabinClass | null;
  const retId = params.get("ret");
  const retCabin = params.get("retCabin") as CabinClass | null;

  const { data: outbound, loading, error } = useApi<FlightDetails>(outId ? `/flights/${outId}` : null);
  const { data: ret } = useApi<FlightDetails>(retId ? `/flights/${retId}` : null);

  const [passengers, setPassengers] = useState<PassengerForm[]>(() => [
    ...Array.from({ length: counts.adults }, (_, i): PassengerForm => ({ type: "adult", fullName: i === 0 ? user?.name ?? "" : "", dateOfBirth: "", passportNumber: "", extraBags: [] })),
    ...Array.from({ length: counts.children }, (): PassengerForm => ({ type: "child", fullName: "", dateOfBirth: "", passportNumber: "", extraBags: [] })),
    ...Array.from({ length: counts.infants }, (): PassengerForm => ({ type: "infant", fullName: "", dateOfBirth: "", passportNumber: "", extraBags: [] })),
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [checking, setChecking] = useState(false);
  const [holding, setHolding] = useState(false);

  const outCabinInfo = outbound?.cabins.find((c) => c.class === outCabin);
  const bagRules = outbound?.baggagePolicy;
  const canAddBags = !!bagRules?.extraBagPrice && bagRules.maxExtraBags > 0;

  const body = useMemo(
    () => ({
      outboundFlightId: outId,
      outboundCabinClass: outCabin,
      ...(retId ? { returnFlightId: retId, returnCabinClass: retCabin } : {}),
      passengers: passengers.map((p) => ({
        type: p.type,
        fullName: p.fullName.trim(),
        dateOfBirth: p.dateOfBirth,
        passportNumber: p.passportNumber.trim(),
        extraBags: p.extraBags.map((b) => ({ weightKg: Number(b.weightKg) })),
      })),
    }),
    [outId, outCabin, retId, retCabin, passengers],
  );

  const update = (i: number, patch: Partial<PassengerForm>) => {
    setSummary(null);
    setPassengers((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    passengers.forEach((p, i) => {
      if (!p.fullName.trim()) next[`passengers.${i}.fullName`] = "Full name is required";
      if (!p.dateOfBirth) next[`passengers.${i}.dateOfBirth`] = "Date of birth is required";
      if (!/^[A-Za-z0-9]{5,20}$/.test(p.passportNumber.trim())) next[`passengers.${i}.passportNumber`] = "5 to 20 letters or digits";
      p.extraBags.forEach((b, j) => {
        const w = Number(b.weightKg);
        if (!w || w <= 0) next[`passengers.${i}.extraBags.${j}.weightKg`] = "Enter the weight";
        else if (outCabinInfo && w > outCabinInfo.maxBagWeightKg) next[`passengers.${i}.extraBags.${j}.weightKg`] = `At most ${outCabinInfo.maxBagWeightKg} kg`;
      });
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const showApiError = (err: unknown) => {
    if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
    setFormError(errorMessage(err));
  };

  const checkPrice = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setChecking(true);
    try {
      setSummary(await api.post<Summary>("/flight-bookings", body));
    } catch (err) {
      showApiError(err);
    } finally {
      setChecking(false);
    }
  };

  const hold = async () => {
    setFormError(null);
    setHolding(true);
    try {
      const booking = await api.post<{ id: string }>("/flight-bookings/hold", body);
      router.push(`/checkout/flight/${booking.id}`);
    } catch (err) {
      showApiError(err);
      setHolding(false);
    }
  };

  if (!outId || !outCabin) return <EmptyState title="Pick a flight first" message="Search for flights and choose a cabin to continue" action={<ButtonLink href="/flights">Search flights</ButtonLink>} />;
  if (loading) return <Spinner className="py-32" />;
  if (error || !outbound) return <ErrorState message={error ?? "Flight not found"} />;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <form onSubmit={checkPrice} noValidate>
        <Link href="/flights" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Flights
        </Link>
        <h1 className="mt-6 text-[28px] leading-tight font-medium tracking-[-0.01em]">Who is flying</h1>
        <p className="mt-2 text-[15px] text-ink-2">Names must match the passports. Ages are checked against the departure date</p>

        <div className="mt-8 grid gap-4">
          {passengers.map((p, i) => (
            <section key={i} className="rounded-2xl border border-line bg-surface p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[15px] font-medium">Passenger {i + 1}</h2>
                <span className="text-xs text-muted">{TYPE_LABEL[p.type]}</span>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Full name" error={errors[`passengers.${i}.fullName`]} className="sm:col-span-2">
                  <Input value={p.fullName} onChange={(e) => update(i, { fullName: e.target.value })} autoComplete={i === 0 ? "name" : "off"} invalid={!!errors[`passengers.${i}.fullName`]} />
                </Field>
                <Field label="Date of birth" error={errors[`passengers.${i}.dateOfBirth`]}>
                  <Input type="date" value={p.dateOfBirth} onChange={(e) => update(i, { dateOfBirth: e.target.value })} invalid={!!errors[`passengers.${i}.dateOfBirth`]} />
                </Field>
                <Field label="Passport number" error={errors[`passengers.${i}.passportNumber`]}>
                  <Input value={p.passportNumber} onChange={(e) => update(i, { passportNumber: e.target.value.toUpperCase() })} className="font-mono" invalid={!!errors[`passengers.${i}.passportNumber`]} />
                </Field>
              </div>

              {canAddBags && p.type !== "infant" && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-start gap-2 text-sm text-ink-2">
                      <Luggage size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-muted" />
                      <span>
                        Extra bags <span className="block text-muted sm:inline">{formatMoney(bagRules!.extraBagPrice)} each, max {bagRules!.maxExtraBags}</span>
                      </span>
                    </p>
                    {p.extraBags.length < bagRules!.maxExtraBags && (
                      <button type="button" onClick={() => update(i, { extraBags: [...p.extraBags, { weightKg: "" }] })} className="flex shrink-0 cursor-pointer items-center gap-1 text-sm whitespace-nowrap text-brand-700 hover:underline">
                        <Plus size={14} strokeWidth={1.5} />
                        Add bag
                      </button>
                    )}
                  </div>
                  <AnimatePresence initial={false}>
                    {p.extraBags.map((b, j) => (
                      <motion.div key={j} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={softSpring} className="overflow-hidden">
                        <div className="mt-3 flex items-start gap-3">
                          <Field error={errors[`passengers.${i}.extraBags.${j}.weightKg`]} className="flex-1">
                            <Input
                              type="number"
                              min={1}
                              max={outCabinInfo?.maxBagWeightKg}
                              placeholder={`Bag ${j + 1} weight, up to ${outCabinInfo?.maxBagWeightKg ?? ""} kg`}
                              aria-label={`Bag ${j + 1} weight in kg`}
                              value={b.weightKg}
                              onChange={(e) => update(i, { extraBags: p.extraBags.map((x, k) => (k === j ? { weightKg: e.target.value } : x)) })}
                            />
                          </Field>
                          <button type="button" aria-label={`Remove bag ${j + 1}`} onClick={() => update(i, { extraBags: p.extraBags.filter((_, k) => k !== j) })} className="flex size-11 cursor-pointer items-center justify-center text-muted hover:text-ink">
                            <X size={16} strokeWidth={1.5} />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </section>
          ))}
        </div>

        {formError && <div className="mt-6"><Alert>{formError}</Alert></div>}

        <div className="mt-6">
          <Button type="submit" variant={summary ? "secondary" : "primary"} loading={checking}>
            {summary ? "Check price again" : "Check price"}
          </Button>
        </div>
      </form>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <p className="text-xs text-muted">
            {outbound.airline?.name} · <span className="font-mono">{outbound.flightNumber}</span> · {outCabin}
          </p>
          <div className="mt-4">
            <RouteHeader from={outbound.departure.airport} to={outbound.arrival.airport} depLocal={outbound.departure.localTime} arrLocal={outbound.arrival.localTime} minutes={outbound.durationMinutes} compact />
          </div>
          {ret && (
            <div className="mt-6 border-t border-line pt-6">
              <p className="mb-4 text-xs text-muted">
                Return · <span className="font-mono">{ret.flightNumber}</span> · {retCabin}
              </p>
              <RouteHeader from={ret.departure.airport} to={ret.arrival.airport} depLocal={ret.departure.localTime} arrLocal={ret.arrival.localTime} minutes={ret.durationMinutes} compact />
            </div>
          )}

          <AnimatePresence mode="wait">
            {summary ? (
              <motion.div key="sum" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="mt-6 border-t border-line pt-5">
                <dl className="grid gap-2 text-sm">
                  <div className="flex justify-between"><dt className="text-ink-2">Fares</dt><dd className="font-mono tabular-nums">{formatMoney(summary.fareTotal, summary.currency)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-2">Extra bags</dt><dd className="font-mono tabular-nums">{formatMoney(summary.baggageTotal, summary.currency)}</dd></div>
                  <div className="mt-2 flex justify-between border-t border-line pt-3 text-[15px]"><dt className="font-medium">Total</dt><dd className="font-mono font-medium tabular-nums">{formatMoney(summary.total, summary.currency)}</dd></div>
                </dl>
                <Button className="mt-5 w-full" loading={holding} onClick={hold}>Hold seats and pay</Button>
                <p className="mt-3 text-xs leading-relaxed text-muted">Your seats are held for 10 minutes while you accept the policies and pay</p>
              </motion.div>
            ) : (
              <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 border-t border-line pt-5 text-sm text-ink-2">
                Fill in the passengers and check the price
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </aside>
    </div>
  );
}

export default function BookFlightPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <Suspense fallback={<Spinner />}>
          <BookFlight />
        </Suspense>
      </Container>
    </RequireAuth>
  );
}
