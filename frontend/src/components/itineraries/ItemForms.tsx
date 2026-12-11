"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import type { City } from "@/lib/hotels";
import { useApi } from "@/lib/use-api";
import { BUDGET_CATEGORIES, parseAmount, type Activity, type Budget, type BudgetCategory, type Day, type TransportCost } from "@/lib/itineraries";

const fieldErrors = (err: unknown) => (err instanceof ApiError && err.errors?.length ? Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])) : {});

function CurrencySelect({ value, onChange, currencies }: { value: string; onChange: (v: string) => void; currencies: string[] }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
    </Select>
  );
}

function Actions({ saving, onClose, label }: { saving: boolean; onClose: () => void; label: string }) {
  return (
    <div className="flex justify-end gap-3 pt-2">
      <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
      <Button type="submit" loading={saving}>{label}</Button>
    </div>
  );
}

/** ITN-08 to ITN-11: add or edit an activity. Time and cost are optional. */
export function ActivityForm({ open, activity, cityId, currencies, defaultCurrency, onClose, onSubmit }: { open: boolean; activity: Activity | null; cityId?: string; currencies: string[]; defaultCurrency: string; onClose: () => void; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const { data: attractions } = useApi<{ _id: string; name: string }[]>(cityId && !activity ? "/attractions" : null, { cityId });
  const [form, setForm] = useState({ name: activity?.name ?? "", description: activity?.description ?? "", time: activity?.time ?? "", cost: activity?.cost != null ? String(activity.cost) : "", currency: activity?.currency ?? defaultCurrency });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Give the activity a name";
    if (form.name.trim().length > 150) next.name = "150 characters at most";
    const cost = parseAmount(form.cost);
    if (Number.isNaN(cost)) next.cost = "A number, 0 or more, with up to 2 decimals";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = { name: form.name.trim(), description: form.description.trim() };
      if (activity) {
        body.time = form.time || null;
        body.cost = cost;
        if (cost !== null) body.currency = form.currency;
      } else {
        if (form.time) body.time = form.time;
        if (cost !== null) { body.cost = cost; body.currency = form.currency; }
      }
      await onSubmit(body);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={activity ? "Edit activity" : "Add activity"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Name" error={errors.name}><Input autoFocus maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} /></Field>
        {!!attractions?.length && (
          <div className="-mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted">Popular here:</span>
            {attractions.slice(0, 6).map((a) => (
              <button key={a._id} type="button" onClick={() => setForm({ ...form, name: a.name })} className="cursor-pointer rounded-md bg-raised px-2 py-1 text-xs text-ink-2 hover:text-ink">{a.name}</button>
            ))}
          </div>
        )}
        <Field label="Description" hint="Optional"><Textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_110px]">
          <Field label="Time" hint="Optional" error={errors.time}><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
          <Field label="Cost" hint="Optional" error={errors.cost}><Input inputMode="decimal" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} invalid={!!errors.cost} /></Field>
          <Field label="Currency" className="col-span-2 sm:col-span-1"><CurrencySelect value={form.currency} onChange={(currency) => setForm({ ...form, currency })} currencies={currencies} /></Field>
        </div>
        <Actions saving={saving} onClose={onClose} label={activity ? "Save" : "Add activity"} />
      </form>
    </Modal>
  );
}

/** ITN-12, ITN-13: a budget line for one day. */
export function BudgetForm({ open, budget, currencies, defaultCurrency, onClose, onSubmit }: { open: boolean; budget: Budget | null; currencies: string[]; defaultCurrency: string; onClose: () => void; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState({ category: (budget?.category ?? "food") as BudgetCategory, amount: budget ? String(budget.amount) : "", currency: budget?.currency ?? defaultCurrency, description: budget?.description ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    const next: Record<string, string> = {};
    if (amount === null || Number.isNaN(amount)) next.amount = "A number, 0 or more, with up to 2 decimals";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({ category: form.category, amount, currency: form.currency, description: form.description.trim() });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={budget ? "Edit budget" : "Add budget"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Category">
          <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as BudgetCategory })}>
            {BUDGET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Amount" error={errors.amount}><Input autoFocus inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} invalid={!!errors.amount} /></Field>
          <Field label="Currency"><CurrencySelect value={form.currency} onChange={(currency) => setForm({ ...form, currency })} currencies={currencies} /></Field>
        </div>
        <Field label="Note" hint="Optional, like Dinner"><Input maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Actions saving={saving} onClose={onClose} label={budget ? "Save" : "Add budget"} />
      </form>
    </Modal>
  );
}

/** ITN-05, ITN-06: add a day in a city, at an optional position; or edit a day's city and notes. */
export function DayForm({ open, day, cities, dayCount, onClose, onSubmit }: { open: boolean; day: Day | null; cities: City[]; dayCount: number; onClose: () => void; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState({ cityId: day?.cityId ?? "", notes: day?.notes ?? "", position: String(dayCount + 1) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.cityId) next.cityId = "Choose a city";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = { cityId: form.cityId, notes: form.notes.trim() };
      if (!day && Number(form.position) <= dayCount) body.position = Number(form.position);
      await onSubmit(body);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={day ? `Edit day ${day.dayNumber}` : "Add a day"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="City" error={errors.cityId}>
          <Select value={form.cityId} onChange={(e) => setForm({ ...form, cityId: e.target.value })} invalid={!!errors.cityId}>
            <option value="">Choose a city</option>
            {cities.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
        </Field>
        {!day && dayCount > 0 && (
          <Field label="Position">
            <Select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}>
              {Array.from({ length: dayCount + 1 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n > dayCount ? "At the end" : `Before day ${n}`}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Notes" hint="Optional"><Textarea rows={3} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        <Actions saving={saving} onClose={onClose} label={day ? "Save" : "Add day"} />
      </form>
    </Modal>
  );
}

/** ITN-14: intercity transport between two different cities, tied to a day. */
export function TransportForm({ open, cost, days, cities, currencies, defaultCurrency, onClose, onSubmit }: { open: boolean; cost: TransportCost | null; days: Day[]; cities: City[]; currencies: string[]; defaultCurrency: string; onClose: () => void; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState({ mode: cost?.mode ?? "", fromCityId: cost?.fromCityId ?? "", toCityId: cost?.toCityId ?? "", amount: cost ? String(cost.amount) : "", currency: cost?.currency ?? defaultCurrency, dayId: cost?.dayId ?? days[0]?.id ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    const next: Record<string, string> = {};
    if (!form.mode.trim()) next.mode = "Like Train, Bus or Flight";
    if (!form.fromCityId) next.fromCityId = "Choose a city";
    if (!form.toCityId) next.toCityId = "Choose a city";
    if (form.fromCityId && form.fromCityId === form.toCityId) next.toCityId = "Must be a different city";
    if (amount === null || Number.isNaN(amount)) next.amount = "A number, 0 or more, with up to 2 decimals";
    if (!form.dayId) next.dayId = "Choose a day";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({ mode: form.mode.trim(), fromCityId: form.fromCityId, toCityId: form.toCityId, amount, currency: form.currency, dayId: form.dayId });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const citySelect = (k: "fromCityId" | "toCityId") => (
    <Select value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} invalid={!!errors[k]}>
      <option value="">Choose a city</option>
      {cities.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
    </Select>
  );

  return (
    <Modal open={open} onClose={onClose} title={cost ? "Edit transport" : "Add intercity transport"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mode" error={errors.mode}><Input autoFocus maxLength={50} placeholder="Train" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} invalid={!!errors.mode} /></Field>
          <Field label="Day" error={errors.dayId}>
            <Select value={form.dayId} onChange={(e) => setForm({ ...form, dayId: e.target.value })}>
              {days.map((d) => <option key={d.id} value={d.id}>Day {d.dayNumber} · {d.cityName}</option>)}
            </Select>
          </Field>
          <Field label="From" error={errors.fromCityId}>{citySelect("fromCityId")}</Field>
          <Field label="To" error={errors.toCityId}>{citySelect("toCityId")}</Field>
        </div>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Amount" error={errors.amount}><Input inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} invalid={!!errors.amount} /></Field>
          <Field label="Currency"><CurrencySelect value={form.currency} onChange={(currency) => setForm({ ...form, currency })} currencies={currencies} /></Field>
        </div>
        <Actions saving={saving} onClose={onClose} label={cost ? "Save" : "Add transport"} />
      </form>
    </Modal>
  );
}
