"use client";

import { Plane, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AirportSelect } from "@/components/flights/AirportSelect";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { AirlineProfile } from "@/components/moderator/AirlineProfile";
import { CabinFields, cabinErrors, cabinPayload, emptyCabin, type CabinForm } from "@/components/moderator/CabinFields";
import { Stagger } from "@/components/motion";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Pagination, Spinner, statusTone, Tabs } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { CABIN_CLASSES, clock, duration, localDay, type Airport, type Flight } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

/** FLT-03, FLT-04: create a flight with its cabins. Times are local to each airport. */
function CreateFlight({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data: airports } = useApi<Airport[]>(open ? "/airports" : null);
  const [form, setForm] = useState({ flightNumber: "", departureAirport: "", arrivalAirport: "", departureLocal: "", arrivalLocal: "" });
  const [cabins, setCabins] = useState<CabinForm[]>([emptyCabin("Economy")]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cabinErrs, setCabinErrs] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[A-Za-z0-9]{2,8}$/.test(form.flightNumber.trim())) next.flightNumber = "2 to 8 letters or digits, like MS101";
    if (!form.departureAirport) next.departureAirport = "Choose an airport";
    if (!form.arrivalAirport) next.arrivalAirport = "Choose an airport";
    if (!form.departureLocal) next.departureLocal = "Required";
    if (!form.arrivalLocal) next.arrivalLocal = "Required";
    const ce = cabins.map(cabinErrors);
    setErrors(next);
    setCabinErrs(ce);
    setError(null);
    if (Object.keys(next).length || ce.some((x) => Object.keys(x).length)) return;

    setSaving(true);
    try {
      const created = await api.post<{ id: string }>("/flights", { ...form, flightNumber: form.flightNumber.trim().toUpperCase(), cabins: cabins.map(cabinPayload) });
      router.push(`/moderator/airline/flights/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  return (
    <Modal open={open} onClose={onClose} title="New flight">
      <form onSubmit={onSubmit} className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Flight number" error={errors.flightNumber}>
          <Input value={form.flightNumber} onChange={(e) => set("flightNumber")(e.target.value)} placeholder="MS101" className="font-mono uppercase" invalid={!!errors.flightNumber} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="From" error={errors.departureAirport}>
            <AirportSelect label="From" airports={airports ?? []} value={form.departureAirport} onChange={set("departureAirport")} exclude={form.arrivalAirport} invalid={!!errors.departureAirport} />
          </Field>
          <Field label="To" error={errors.arrivalAirport}>
            <AirportSelect label="To" airports={airports ?? []} value={form.arrivalAirport} onChange={set("arrivalAirport")} exclude={form.departureAirport} invalid={!!errors.arrivalAirport} />
          </Field>
          <Field label="Departs (local time at departure airport)" error={errors.departureLocal}>
            <Input type="datetime-local" value={form.departureLocal} onChange={(e) => set("departureLocal")(e.target.value)} invalid={!!errors.departureLocal} />
          </Field>
          <Field label="Arrives (local time at arrival airport)" error={errors.arrivalLocal}>
            <Input type="datetime-local" value={form.arrivalLocal} onChange={(e) => set("arrivalLocal")(e.target.value)} invalid={!!errors.arrivalLocal} />
          </Field>
        </div>

        <div className="mt-2 grid gap-3 border-t border-line pt-4">
          <p className="text-sm font-medium text-ink-2">Cabins</p>
          {cabins.map((c, i) => (
            <CabinFields
              key={i}
              value={c}
              errors={cabinErrs[i]}
              takenClasses={cabins.map((x) => x.class)}
              onChange={(v) => setCabins(cabins.map((x, j) => (j === i ? v : x)))}
              onRemove={cabins.length > 1 ? () => setCabins(cabins.filter((_, j) => j !== i)) : undefined}
            />
          ))}
          {cabins.length < CABIN_CLASSES.length && (
            <button type="button" onClick={() => setCabins([...cabins, emptyCabin(CABIN_CLASSES.find((x) => !cabins.some((c) => c.class === x))!)])} className="flex w-fit cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline">
              <Plus size={14} strokeWidth={1.5} />
              Add cabin
            </button>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Create flight</Button>
        </div>
      </form>
    </Modal>
  );
}

/** FLT-05, FLT-29: the airline moderator's flights. */
function AirlineDashboard() {
  const [view, setView] = useState<"flights" | "airline">("flights");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data, loading, error, reload } = useApi<Paginated<Flight & { status: string }>>("/flights/mine", { page, status: status || undefined });

  return (
    <>
      <PageHeader title="Airline dashboard" subtitle="Your flights, cabins, seats and passengers" action={<Button icon={<Plus size={16} strokeWidth={1.5} />} onClick={() => setCreating(true)}>New flight</Button>} />

      <Tabs className="mb-6" value={view} onChange={setView} options={[{ value: "flights", label: "Flights" }, { value: "airline", label: "Airline and policies" }]} />
      {view === "airline" ? <AirlineProfile /> : <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Tabs value={status || "all"} onChange={(v) => { setStatus(v === "all" ? "" : v); setPage(1); }} options={[{ value: "all", label: "All" }, { value: "Scheduled", label: "Scheduled" }, { value: "Departed", label: "Departed" }, { value: "Cancelled", label: "Cancelled" }]} />
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState icon={<Plane size={24} strokeWidth={1.5} />} title="No flights yet" message="Create your first flight with its cabins and prices" action={<Button onClick={() => setCreating(true)}>New flight</Button>} />
      ) : (
        <>
          <Stagger className="grid gap-3">
            {data.items.map((f) => (
              <Card key={f.id} hover className="relative p-5">
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                  <div className="min-w-40">
                    <div className="flex items-center gap-2">
                      <Link href={`/moderator/airline/flights/${f.id}`} className="font-mono text-[15px] font-medium after:absolute after:inset-0">{f.flightNumber}</Link>
                      <Badge tone={statusTone(f.status)}>{f.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{localDay(f.departure.localTime)}</p>
                  </div>
                  <p className="font-mono text-sm tabular-nums">
                    {f.departure.airport} {clock(f.departure.localTime)} → {f.arrival.airport} {clock(f.arrival.localTime)} <span className="text-muted">· {duration(f.durationMinutes)}</span>
                  </p>
                  <ul className="ml-auto flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
                    {f.cabins.map((c) => (
                      <li key={c.id}>
                        {c.class} <span className="font-mono tabular-nums">{c.seats - c.seatsRemaining}/{c.seats}</span> · <span className="font-mono">{formatMoney(c.price)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      </>}
      <CreateFlight open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

export default function AirlineModeratorPage() {
  return (
    <RequireAuth roles={["airline_moderator"]}>
      <Container className="py-12">
        <AirlineDashboard />
      </Container>
    </RequireAuth>
  );
}

