"use client";

import { useState } from "react";
import { Alert, Button, EmptyState, Field, Modal, Select, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { LinkedBooking } from "@/lib/itineraries";
import { useApi } from "@/lib/use-api";

/** ITN-27 (bonus): pick one of my Confirmed bookings and link it to a day. */
export function LinkBookingForm({ itineraryId, dayLabel, onClose, onSubmit }: { itineraryId: string; dayLabel: string; onClose: () => void; onSubmit: (body: { type: string; bookingId: string }) => Promise<void> }) {
  const { data, loading, error } = useApi<Omit<LinkedBooking, "id">[]>(`/itineraries/${itineraryId}/linkable-bookings`);
  const [choice, setChoice] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const b = data?.find((x) => x.bookingId === choice);
    if (!b) return setFormError("Choose a booking");
    setSaving(true);
    setFormError(null);
    try {
      await onSubmit({ type: b.type, bookingId: b.bookingId });
    } catch (err) {
      setFormError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Link a booking to ${dayLabel}`}>
      {loading ? <Spinner /> : error ? <Alert>{error}</Alert> : !data?.length ? (
        <EmptyState title="No bookings to link" message="Only your Confirmed or Completed flights and hotel stays can be linked, once each" />
      ) : (
        <div className="grid gap-4">
          {formError && <Alert>{formError}</Alert>}
          <Field label="Booking" hint="Hotels count as accommodation, flights as intercity transport in the budget">
            <Select value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Choose a booking</option>
              {data.map((b) => <option key={b.bookingId} value={b.bookingId}>{b.label}{b.reference ? ` · ${b.reference}` : ""} · {formatMoney(b.amount, b.currency)}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button loading={saving} onClick={submit}>Link booking</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
