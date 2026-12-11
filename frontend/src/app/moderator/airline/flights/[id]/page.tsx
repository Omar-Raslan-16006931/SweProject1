"use client";

import { ArrowLeft, Download, Pencil, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { RouteHeader } from "@/components/flights/RouteHeader";
import { EditFlight } from "@/components/moderator/EditFlight";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { CabinFields, cabinErrors, cabinPayload, emptyCabin, type CabinForm } from "@/components/moderator/CabinFields";
import { FadeIn } from "@/components/motion";
import { Alert, Badge, Button, ConfirmModal, EmptyState, ErrorState, Modal, Pagination, Spinner, statusTone, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CABIN_CLASSES, type Cabin, type FlightDetails } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface BookingRow {
  bookingId: string;
  reference: string | null;
  status: string;
  cabin: string;
  seats: number;
  passengers: { fullName: string; type: string }[];
}

type Bookings = Paginated<BookingRow> & { seatsRemaining: { class: string; seats: number; booked: number; held: number; remaining: number }[] };

/** FLT-04, FLT-05, FLT-06, FLT-29: one flight's cabins, cancellation and passenger list. */
function ModeratorFlight() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: f, loading, error, reload } = useApi<FlightDetails>(`/flights/${id}`);
  const [page, setPage] = useState(1);
  const { data: bookings, reload: reloadBookings } = useApi<Bookings>(`/flights/${id}/bookings`, { page });

  const [editing, setEditing] = useState<{ cabin: Cabin | null; form: CabinForm } | null>(null);
  const [cabinErr, setCabinErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [editFlight, setEditFlight] = useState(false);

  const openEdit = (cabin: Cabin | null) => {
    setCabinErr({});
    setSaveError(null);
    setEditing({
      cabin,
      form: cabin
        ? { class: cabin.class, seats: String(cabin.seats), price: String(cabin.price), freeBags: String(cabin.freeBags), maxBagWeightKg: String(cabin.maxBagWeightKg) }
        : emptyCabin(CABIN_CLASSES.find((c) => !f?.cabins.some((x) => x.class === c)) ?? "Economy"),
    });
  };

  const saveCabin = async () => {
    if (!editing) return;
    const e = cabinErrors(editing.form);
    setCabinErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setSaveError(null);
    try {
      const body = cabinPayload(editing.form);
      if (editing.cabin) {
        const { class: _cls, ...rest } = body;
        void _cls;
        await api.patch(`/flights/${id}/cabins/${editing.cabin.id}`, rest);
      } else {
        await api.post(`/flights/${id}/cabins`, body);
      }
      setEditing(null);
      toast(editing.cabin ? "Cabin updated" : "Cabin added");
      await Promise.all([reload(), reloadBookings()]);
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const cancelFlight = async () => {
    setCancelling(true);
    try {
      await api.post(`/flights/${id}/cancel`);
      toast("Flight cancelled. Passengers are refunded and notified");
      setConfirmCancel(false);
      await Promise.all([reload(), reloadBookings()]);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !f) return <ErrorState message={error ?? "Flight not found"} onRetry={reload} />;

  const scheduled = f.status === "Scheduled";

  return (
    <FadeIn>
      <Link href="/moderator/airline" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Airline dashboard
      </Link>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="font-mono text-[28px] font-medium">{f.flightNumber}</h1>
          <Badge tone={statusTone(f.status)}>{f.status}</Badge>
        </div>
        {scheduled && (
          <div className="flex gap-2">
            <Button variant="secondary" icon={<Pencil size={16} strokeWidth={1.5} />} onClick={() => setEditFlight(true)}>Edit flight</Button>
            <Button variant="secondary" className="text-danger" onClick={() => setConfirmCancel(true)}>Cancel flight</Button>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <RouteHeader from={f.departure.airport} to={f.arrival.airport} fromName={f.departure.name} toName={f.arrival.name} depLocal={f.departure.localTime} arrLocal={f.arrival.localTime} minutes={f.durationMinutes} />
      </div>

      {/* Cabins */}
      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Cabins</h2>
          {scheduled && f.cabins.length < CABIN_CLASSES.length && (
            <Button variant="secondary" size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => openEdit(null)}>Add cabin</Button>
          )}
        </div>
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
          {f.cabins.map((c) => {
            const live = bookings?.seatsRemaining.find((s) => s.class === c.class);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
                <p className="min-w-36 flex-1 text-[15px] font-medium">{c.class}</p>
                <p className="text-sm text-ink-2">
                  <span className="font-mono tabular-nums">{live ? live.booked : c.seats - c.seatsRemaining}</span> booked
                  {live && live.held > 0 && <> · <span className="font-mono tabular-nums">{live.held}</span> held</>} · <span className="font-mono tabular-nums">{c.seatsRemaining}</span> of {c.seats} left
                </p>
                <p className="text-sm text-ink-2">{c.freeBags} bags · {c.maxBagWeightKg} kg</p>
                <p className="font-mono text-[15px] tabular-nums">{formatMoney(c.price)}</p>
                {scheduled && (
                  <button onClick={() => openEdit(c)} aria-label={`Edit ${c.class}`} className="flex size-9 cursor-pointer items-center justify-center text-muted transition-colors hover:text-ink">
                    <Pencil size={16} strokeWidth={1.5} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Bookings */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Bookings</h2>
          <a href={`/api/flights/${id}/passengers/export`} className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-raised">
            <Download size={14} strokeWidth={1.5} className="text-muted" />
            Passenger list (CSV)
          </a>
        </div>
        {!bookings ? (
          <Spinner />
        ) : !bookings.items.length ? (
          <EmptyState icon={<Users size={24} strokeWidth={1.5} />} title="No bookings yet" />
        ) : (
          <>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th className="px-5 py-3 font-normal">Reference</th>
                    <th className="px-5 py-3 font-normal">Status</th>
                    <th className="px-5 py-3 font-normal">Cabin</th>
                    <th className="px-5 py-3 font-normal">Seats</th>
                    <th className="px-5 py-3 font-normal">Passengers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bookings.items.map((b) => (
                    <tr key={b.bookingId}>
                      <td className="px-5 py-3 font-mono text-xs">{b.reference ?? "–"}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(b.status)}>{b.status}</Badge></td>
                      <td className="px-5 py-3 text-ink-2">{b.cabin}</td>
                      <td className="px-5 py-3 font-mono tabular-nums">{b.seats}</td>
                      <td className="px-5 py-3 text-ink-2">{b.passengers.map((p) => `${p.fullName} (${p.type})`).join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={bookings.page} totalPages={bookings.totalPages} onChange={setPage} />
          </>
        )}
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.cabin ? `Edit ${editing.cabin.class}` : "Add cabin"}>
        {editing && (
          <div className="grid gap-4">
            {saveError && <Alert>{saveError}</Alert>}
            <CabinFields value={editing.form} errors={cabinErr} lockClass={!!editing.cabin} takenClasses={f.cabins.map((c) => c.class)} onChange={(form) => setEditing({ ...editing, form })} />
            {editing.cabin && <p className="text-xs text-muted">Seats cannot go below the seats already booked or held. A price change only applies to new bookings</p>}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button loading={saving} onClick={saveCabin}>Save</Button>
            </div>
          </div>
        )}
      </Modal>

      {editFlight && (
        <EditFlight
          flight={f}
          hasBookings={!!bookings?.total}
          onClose={() => setEditFlight(false)}
          onSaved={async () => { setEditFlight(false); toast("Flight updated"); await reload(); }}
        />
      )}

      <ConfirmModal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={cancelFlight}
        loading={cancelling}
        danger
        title={`Cancel ${f.flightNumber}?`}
        message="Every confirmed passenger gets a full refund and a notification. This cannot be undone"
        confirmText="Cancel flight"
      />
    </FadeIn>
  );
}

export default function ModeratorFlightPage() {
  return (
    <RequireAuth roles={["airline_moderator"]}>
      <Container className="py-12">
        <ModeratorFlight />
      </Container>
    </RequireAuth>
  );
}
