"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Modal, Select } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import type { Itinerary } from "@/lib/itineraries";
import { useApi } from "@/lib/use-api";

/** ITN-02: change title, countries or start date. Moving the start date shifts every day with it. */
export function EditTrip({ open, itinerary, onClose, onSubmit }: { open: boolean; itinerary: Itinerary; onClose: () => void; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const { data: countries } = useApi<{ _id: string; name: string }[]>("/countries");
  const [title, setTitle] = useState(itinerary.title);
  const [picked, setPicked] = useState<string[]>(itinerary.countries);
  const [startDate, setStartDate] = useState(itinerary.startDate);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const name = (code: string) => countries?.find((c) => c._id === code)?.name ?? code;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Give your trip a title";
    if (!picked.length) next.countries = "Pick at least one country";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) next.startDate = "Pick a start date";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), countries: picked, startDate });
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit trip">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Title" error={errors.title} hint={`${title.length}/100`}>
          <Input value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} invalid={!!errors.title} />
        </Field>
        <Field label="Countries" error={errors.countries}>
          <Select value="" onChange={(e) => e.target.value && !picked.includes(e.target.value) && setPicked([...picked, e.target.value])} invalid={!!errors.countries}>
            <option value="">Add a country</option>
            {(countries ?? []).filter((c) => !picked.includes(c._id)).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
        </Field>
        {picked.length > 0 && (
          <div className="-mt-1 flex flex-wrap gap-1.5">
            {picked.map((code) => (
              <button key={code} type="button" onClick={() => setPicked(picked.filter((x) => x !== code))} className="cursor-pointer rounded-md bg-raised px-2 py-1 text-xs text-ink-2 hover:text-ink" aria-label={`Remove ${name(code)}`}>{name(code)} ×</button>
            ))}
          </div>
        )}
        <Field label="Start date" error={errors.startDate} hint="Every day moves with the start date">
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} invalid={!!errors.startDate} />
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
