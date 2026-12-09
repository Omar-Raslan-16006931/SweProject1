"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, PlaneTakeoff, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { AirportSelect } from "@/components/flights/AirportSelect";
import { Counter } from "@/components/flights/Counter";
import { FlightCard } from "@/components/flights/FlightCard";
import { Container } from "@/components/layout/Container";
import { Stagger } from "@/components/motion";
import { Alert, Button, ButtonLink, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, Select, Spinner, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CABIN_CLASSES, readCounts, type Airport, type CabinClass, type Flight } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import { softSpring } from "@/lib/motion";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

type TripType = "one-way" | "round-trip";
type Leg = Paginated<Flight> & { message?: string };
interface SearchResult {
  outbound: Leg;
  return?: Leg;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** FLT-11, FLT-12, FLT-15: search one-way / round-trip flights, filter by cabin and price, sort. */
function FlightSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: airports } = useApi<Airport[]>("/airports");

  // Form state starts from the URL so a search can be shared and survives a reload.
  const [tripType, setTripType] = useState<TripType>((params.get("tripType") as TripType) || "one-way");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");
  const [date, setDate] = useState(params.get("date") ?? "");
  const [returnDate, setReturnDate] = useState(params.get("returnDate") ?? "");
  const [counts, setCounts] = useState(readCounts(params));
  const [cabinClass, setCabinClass] = useState(params.get("cabinClass") ?? "");
  const [showPassengers, setShowPassengers] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [sortBy, setSortBy] = useState(params.get("sortBy") ?? "departureTime");
  const [minPrice, setMinPrice] = useState(params.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");
  const [page, setPage] = useState(1);

  const [outSel, setOutSel] = useState<{ id: string; cabin: CabinClass; price: number } | null>(null);
  const [retSel, setRetSel] = useState<{ id: string; cabin: CabinClass; price: number } | null>(null);

  const searched = params.get("from") && params.get("to") && params.get("date");
  const query = useMemo(() => {
    if (!searched) return null;
    const q: Record<string, string | number> = {};
    params.forEach((v, k) => (q[k] = v));
    return { ...q, page };
  }, [params, searched, page]);
  const { data, loading, error, reload } = useApi<SearchResult>(query ? "/flights/search" : null, query ?? undefined);

  const totalPassengers = counts.adults + counts.children + counts.infants;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!from || !to || !date) return setFormError("Choose where from, where to and the departure date");
    if (from === to) return setFormError("Departure and arrival airports must be different");
    if (tripType === "round-trip" && !returnDate) return setFormError("Choose a return date");
    if (tripType === "round-trip" && returnDate < date) return setFormError("The return date cannot be before the departure date");
    if (counts.infants > counts.adults) return setFormError("Each infant must travel with an adult");
    setFormError(null);
    setOutSel(null);
    setRetSel(null);
    setPage(1);
    const q = new URLSearchParams({ from, to, date, tripType, adults: String(counts.adults), children: String(counts.children), infants: String(counts.infants), sortBy });
    if (tripType === "round-trip") q.set("returnDate", returnDate);
    if (cabinClass) q.set("cabinClass", cabinClass);
    if (minPrice) q.set("minPrice", minPrice);
    if (maxPrice) q.set("maxPrice", maxPrice);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const applyFilters = (next: { sortBy?: string; minPrice?: string; maxPrice?: string }) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    setPage(1);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const isRound = params.get("tripType") === "round-trip";
  const ready = outSel && (!isRound || retSel);
  const continueHref = ready
    ? `/flights/book?${new URLSearchParams({
        out: outSel.id,
        outCabin: outSel.cabin,
        ...(retSel ? { ret: retSel.id, retCabin: retSel.cabin } : {}),
        adults: params.get("adults") ?? "1",
        children: params.get("children") ?? "0",
        infants: params.get("infants") ?? "0",
      }).toString()}`
    : "";

  const pick = (leg: "out" | "ret", f: Flight, cabin: CabinClass) => {
    const c = f.cabins.find((x) => x.class === cabin)!;
    const sel = { id: f.id, cabin, price: c.totalFareForPassengers ?? c.price };
    if (leg === "out") setOutSel(outSel?.id === f.id && outSel.cabin === cabin ? null : sel);
    else setRetSel(retSel?.id === f.id && retSel.cabin === cabin ? null : sel);
  };

  const detailsHref = (id: string) => `/flights/${id}?${new URLSearchParams({ adults: String(counts.adults), children: String(counts.children), infants: String(counts.infants) })}`;

  return (
    <>
      <PageHeader title="Flights" subtitle="Search flights and book seats for everyone in one go" />

      {/* Search form */}
      <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-5 sm:p-6" noValidate>
        <Tabs value={tripType} onChange={setTripType} options={[{ value: "one-way", label: "One way" }, { value: "round-trip", label: "Round trip" }]} />

        <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto_1fr_160px_160px]">
          <AirportSelect label="From" airports={airports ?? []} value={from} onChange={setFrom} exclude={to} />
          <button type="button" onClick={swap} aria-label="Swap airports" className="hidden size-11 cursor-pointer items-center justify-center self-center text-muted transition-colors hover:text-ink lg:flex">
            <ArrowLeftRight size={16} strokeWidth={1.5} />
          </button>
          <AirportSelect label="To" airports={airports ?? []} value={to} onChange={setTo} exclude={from} />
          <Input type="date" aria-label="Departure date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          <AnimatePresence initial={false}>
            {tripType === "round-trip" ? (
              <motion.div key="ret" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Input type="date" aria-label="Return date" min={date || today()} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
              </motion.div>
            ) : (
              <div className="hidden lg:block" />
            )}
          </AnimatePresence>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPassengers((s) => !s)}
              aria-expanded={showPassengers}
              className="flex h-11 w-full cursor-pointer items-center justify-between rounded-[10px] border border-ink/12 px-3.5 text-left text-[15px] transition-colors hover:border-ink/20"
            >
              <span>
                {totalPassengers} {totalPassengers === 1 ? "passenger" : "passengers"}
              </span>
              <span className="text-xs text-muted">
                {counts.adults}A {counts.children}C {counts.infants}I
              </span>
            </button>
            <AnimatePresence>
              {showPassengers && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2, transition: { duration: 0.12 } }}
                  transition={softSpring}
                  className="absolute z-20 mt-2 w-full min-w-72 rounded-xl border border-line bg-surface px-4 py-2 shadow-float"
                >
                  <Counter label="Adults" hint="12 years and older" value={counts.adults} min={1} max={9} onChange={(v) => setCounts({ ...counts, adults: v, infants: Math.min(counts.infants, v) })} />
                  <Counter label="Children" hint="2 to 11 years" value={counts.children} min={0} max={9} onChange={(v) => setCounts({ ...counts, children: v })} />
                  <Counter label="Infants" hint="Under 2, on an adult's lap" value={counts.infants} min={0} max={counts.adults} onChange={(v) => setCounts({ ...counts, infants: v })} />
                  <button type="button" onClick={() => setShowPassengers(false)} className="mt-1 mb-1 w-full cursor-pointer rounded-lg py-2 text-sm text-brand-700 hover:bg-brand-50">Done</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <Select aria-label="Cabin class" value={cabinClass} onChange={(e) => setCabinClass(e.target.value)}>
            <option value="">Any cabin</option>
            {CABIN_CLASSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Button type="submit" icon={<PlaneTakeoff size={16} strokeWidth={1.5} />}>Search</Button>
        </div>
        {formError && <div className="mt-4"><Alert>{formError}</Alert></div>}
      </form>

      {/* Results */}
      {searched && (
        <div className="mt-10 grid gap-8 lg:grid-cols-[220px_1fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="flex items-center gap-2 text-sm font-medium"><SlidersHorizontal size={16} strokeWidth={1.5} className="text-muted" />Sort and filter</p>
            <div className="mt-4 grid gap-4">
              <Field label="Sort by">
                <Select value={params.get("sortBy") ?? "departureTime"} onChange={(e) => { setSortBy(e.target.value); applyFilters({ sortBy: e.target.value }); }}>
                  <option value="departureTime">Departure time</option>
                  <option value="price">Lowest price</option>
                  <option value="duration">Shortest</option>
                </Select>
              </Field>
              <Field label="Seat price (USD)">
                <div className="grid grid-cols-2 gap-2">
                  <Input type="number" min={0} placeholder="Min" aria-label="Minimum price" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} onBlur={() => applyFilters({ minPrice })} />
                  <Input type="number" min={0} placeholder="Max" aria-label="Maximum price" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} onBlur={() => applyFilters({ maxPrice })} />
                </div>
              </Field>
            </div>
          </aside>

          <div className="pb-24">
            {loading && !data ? (
              <Spinner />
            ) : error ? (
              <ErrorState message={error} onRetry={reload} />
            ) : data ? (
              <>
                <LegResults
                  title={isRound ? "Outbound" : undefined}
                  leg={data.outbound}
                  selectedId={outSel?.id}
                  selectedCabin={outSel?.cabin}
                  onPick={(f, c) => pick("out", f, c)}
                  detailsHref={detailsHref}
                />
                {data.outbound.totalPages > 1 && <Pagination page={data.outbound.page} totalPages={data.outbound.totalPages} onChange={setPage} />}
                {isRound && data.return && (
                  <div className="mt-12">
                    <LegResults title="Return" leg={data.return} selectedId={retSel?.id} selectedCabin={retSel?.cabin} onPick={(f, c) => pick("ret", f, c)} detailsHref={detailsHref} />
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {!searched && (
        <EmptyState icon={<PlaneTakeoff size={24} strokeWidth={1.5} />} title="Where to next" message="Pick your airports and dates to see available flights and seat prices" />
      )}

      {/* Selection bar */}
      <AnimatePresence>
        {outSel && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={softSpring} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md">
            <Container className="flex h-[72px] items-center justify-between gap-4">
              <div className="text-sm">
                <p className="text-ink-2">
                  {outSel.cabin}
                  {retSel && ` · return ${retSel.cabin}`}
                  {isRound && !retSel && <span className="text-muted"> · now pick a return flight</span>}
                </p>
                <p className="font-mono font-medium tabular-nums">{formatMoney(outSel.price + (retSel?.price ?? 0))} <span className="text-xs font-normal text-muted">fares for {totalPassengers}</span></p>
              </div>
              {ready ? <ButtonLink href={continueHref}>Continue</ButtonLink> : <Button disabled>Continue</Button>}
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function LegResults({ title, leg, selectedId, selectedCabin, onPick, detailsHref }: { title?: string; leg: Leg; selectedId?: string; selectedCabin?: CabinClass; onPick: (f: Flight, c: CabinClass) => void; detailsHref: (id: string) => string }) {
  return (
    <section>
      {title && <h2 className="mb-4 text-lg font-medium">{title}</h2>}
      {!leg.items.length ? (
        <EmptyState title="No flights found" message="Try another date, cabin or price range" />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">
            {leg.total} {leg.total === 1 ? "flight" : "flights"}
          </p>
          <Stagger className="grid gap-3">
            {leg.items.map((f) => (
              <div key={f.id} className={cn(selectedId && selectedId !== f.id && "opacity-70 transition-opacity hover:opacity-100")}>
                <FlightCard flight={f} selected={selectedId === f.id ? selectedCabin : null} onSelect={(c) => onPick(f, c)} detailsHref={detailsHref(f.id)} />
              </div>
            ))}
          </Stagger>
        </>
      )}
    </section>
  );
}

export default function FlightsPage() {
  return (
    <Container className="py-12">
      <Suspense fallback={<Spinner />}>
        <FlightSearch />
      </Suspense>
    </Container>
  );
}
