"use client";

import { Trash2 } from "lucide-react";
import { Field, Input, Select } from "@/components/ui";
import { CABIN_CLASSES, type CabinClass } from "@/lib/flights";

export interface CabinForm {
  class: CabinClass;
  seats: string;
  price: string;
  freeBags: string;
  maxBagWeightKg: string;
}

export const emptyCabin = (cls: CabinClass = "Economy"): CabinForm => ({ class: cls, seats: "", price: "", freeBags: "1", maxBagWeightKg: "23" });

export const cabinPayload = (c: CabinForm) => ({
  class: c.class,
  seats: Number(c.seats),
  price: Number(c.price),
  freeBags: Number(c.freeBags),
  maxBagWeightKg: Number(c.maxBagWeightKg),
});

/** One row of cabin inputs: class, seats, price per seat, free bags, max kg per bag. */
export function CabinFields({ value, onChange, onRemove, takenClasses, lockClass, errors }: { value: CabinForm; onChange: (v: CabinForm) => void; onRemove?: () => void; takenClasses?: CabinClass[]; lockClass?: boolean; errors?: Record<string, string> }) {
  const set = (k: keyof CabinForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]">
      <Field label="Cabin" className="col-span-2 sm:col-span-1">
        <Select value={value.class} onChange={set("class")} disabled={lockClass}>
          {CABIN_CLASSES.filter((c) => c === value.class || !takenClasses?.includes(c)).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </Field>
      <Field label="Seats" error={errors?.seats}>
        <Input type="number" min={1} value={value.seats} onChange={set("seats")} invalid={!!errors?.seats} />
      </Field>
      <Field label="Price (EGP)" error={errors?.price}>
        <Input type="number" min={0.01} step="0.01" value={value.price} onChange={set("price")} invalid={!!errors?.price} />
      </Field>
      <Field label="Free bags">
        <Input type="number" min={0} value={value.freeBags} onChange={set("freeBags")} />
      </Field>
      <Field label="Kg per bag">
        <Input type="number" min={1} value={value.maxBagWeightKg} onChange={set("maxBagWeightKg")} />
      </Field>
      {onRemove ? (
        <button type="button" onClick={onRemove} aria-label="Remove cabin" className="mt-7 flex size-11 cursor-pointer items-center justify-center text-muted transition-colors hover:text-danger">
          <Trash2 size={16} strokeWidth={1.5} />
        </button>
      ) : (
        <span className="hidden sm:block sm:w-11" />
      )}
    </div>
  );
}

/** Client-side checks for a cabin row; the backend validates again. */
export function cabinErrors(c: CabinForm) {
  const e: Record<string, string> = {};
  if (!(Number(c.seats) >= 1) || !Number.isInteger(Number(c.seats))) e.seats = "Whole number, at least 1";
  if (!(Number(c.price) > 0)) e.price = "More than 0";
  return e;
}
