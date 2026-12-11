"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert, Button, Field, Input, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { tiersText } from "@/lib/flights";
import type { Hotel } from "@/lib/hotels";

/** HTL-03: check-in / check-out times and cancellation refund tiers. */
export function HotelPolicies({ hotel, onSaved }: { hotel: Hotel; onSaved: (h: Hotel) => void }) {
  const toast = useToast();
  const [checkIn, setCheckIn] = useState(hotel.checkInTime);
  const [checkOut, setCheckOut] = useState(hotel.checkOutTime);
  const [tiers, setTiers] = useState(hotel.cancellationPolicy.map((t) => ({ daysBefore: String(t.daysBefore), refundPercent: String(t.refundPercent) })));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsed = tiers.map((t) => ({ daysBefore: Number(t.daysBefore), refundPercent: Number(t.refundPercent) }));

  const save = async () => {
    setError(null);
    if (parsed.some((t) => !Number.isInteger(t.daysBefore) || t.daysBefore < 0)) return setError("Days before must be a whole number, 0 or more");
    if (parsed.some((t) => !(t.refundPercent >= 0 && t.refundPercent <= 100))) return setError("Refund must be between 0 and 100%");
    if (new Set(parsed.map((t) => t.daysBefore)).size !== parsed.length) return setError("Each tier needs a different number of days");
    setSaving(true);
    try {
      await api.put(`/hotels/${hotel.id}/policies`, { checkInTime: checkIn, checkOutTime: checkOut, cancellationTiers: parsed });
      onSaved(await api.get<Hotel>(`/hotels/${hotel.id}`));
      toast("Policies saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 rounded-2xl border border-line bg-surface p-6">
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Check-in from"><Input type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></Field>
        <Field label="Check-out by"><Input type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} /></Field>
      </div>
      <div>
        <p className="text-sm font-medium text-ink-2">Cancellation refunds</p>
        <p className="text-xs text-muted">Guests get the refund of the highest tier they qualify for. No tier means no refund</p>
        <div className="mt-3 grid gap-2">
          {tiers.map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <Input type="number" min={0} aria-label="Days before check-in" className="w-24" value={t.daysBefore} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, daysBefore: e.target.value } : x)))} />
              <span className="text-ink-2">+ days before check-in:</span>
              <Input type="number" min={0} max={100} aria-label="Refund percent" className="w-24" value={t.refundPercent} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, refundPercent: e.target.value } : x)))} />
              <span className="text-ink-2">% refund</span>
              <button onClick={() => setTiers(tiers.filter((_, j) => j !== i))} aria-label="Remove tier" className="ml-auto flex size-9 cursor-pointer items-center justify-center text-muted hover:text-danger">
                <Trash2 size={16} strokeWidth={1.5} />
              </button>
            </div>
          ))}
          <button onClick={() => setTiers([...tiers, { daysBefore: "", refundPercent: "" }])} className="flex w-fit cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline">
            <Plus size={14} strokeWidth={1.5} />
            Add tier
          </button>
        </div>
        {tiers.length > 0 && tiers.every((t) => t.daysBefore !== "" && t.refundPercent !== "") && (
          <p className="mt-3 text-xs text-muted">Guests will see: {tiersText([...parsed].sort((a, b) => b.daysBefore - a.daysBefore))}</p>
        )}
      </div>
      <div><Button loading={saving} onClick={save}>Save policies</Button></div>
    </div>
  );
}
