"use client";

import { useState, type FormEvent } from "react";
import { AirportSelect } from "@/components/flights/AirportSelect";
import { Alert, Button, Field, Input, Modal } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { Airport, FlightDetails } from "@/lib/flights";
import { useApi } from "@/lib/use-api";

/** FLT-05: change a scheduled flight's times. Airports can change only while nobody has booked it. */
export function EditFlight({ flight, hasBookings, onClose, onSaved }: { flight: FlightDetails; hasBookings: boolean; onClose: () => void; onSaved: () => void }) {
  const { data: airports } = useApi<Airport[]>("/airports");
  const [form, setForm] = useState({
    departureAirport: flight.departure.airport,
    arrivalAirport: flight.arrival.airport,
    departureLocal: flight.departure.localTime.slice(0, 16),
    arrivalLocal: flight.arrival.localTime.slice(0, 16),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.departureLocal) next.departureLocal = "Required";
    if (!form.arrivalLocal) next.arrivalLocal = "Required";
    if (form.departureAirport === form.arrivalAirport) next.arrivalAirport = "Must be a different airport";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    const body: Record<string, string> = {};
    if (form.departureLocal !== flight.departure.localTime.slice(0, 16)) body.departureLocal = form.departureLocal;
    if (form.arrivalLocal !== flight.arrival.localTime.slice(0, 16)) body.arrivalLocal = form.arrivalLocal;
    if (!hasBookings) {
      if (form.departureAirport !== flight.departure.airport) body.departureAirport = form.departureAirport;
      if (form.arrivalAirport !== flight.arrival.airport) body.arrivalAirport = form.arrivalAirport;
    }
    if (!Object.keys(body).length) return onClose();
    setSaving(true);
    try {
      await api.patch(`/flights/${flight.id}`, body);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Edit ${flight.flightNumber}`}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        {hasBookings && <Alert tone="info">This flight has bookings, so only its times can change. Travelers are notified</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="From" error={errors.departureAirport}>
            <AirportSelect label="From" airports={airports ?? []} value={form.departureAirport} onChange={(v) => setForm({ ...form, departureAirport: v })} exclude={form.arrivalAirport} disabled={hasBookings} />
          </Field>
          <Field label="To" error={errors.arrivalAirport}>
            <AirportSelect label="To" airports={airports ?? []} value={form.arrivalAirport} onChange={(v) => setForm({ ...form, arrivalAirport: v })} exclude={form.departureAirport} disabled={hasBookings} invalid={!!errors.arrivalAirport} />
          </Field>
          <Field label="Departs (local time)" error={errors.departureLocal}><Input type="datetime-local" value={form.departureLocal} onChange={(e) => setForm({ ...form, departureLocal: e.target.value })} invalid={!!errors.departureLocal} /></Field>
          <Field label="Arrives (local time)" error={errors.arrivalLocal}><Input type="datetime-local" value={form.arrivalLocal} onChange={(e) => setForm({ ...form, arrivalLocal: e.target.value })} invalid={!!errors.arrivalLocal} /></Field>
        </div>
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={saving}>Save</Button></div>
      </form>
    </Modal>
  );
}
