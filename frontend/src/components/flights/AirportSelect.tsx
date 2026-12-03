"use client";

import { Select } from "@/components/ui";
import type { Airport } from "@/lib/flights";

/** Predefined airports (FLT-02) as a native select: "Cairo International (CAI)". */
export function AirportSelect({ airports, value, onChange, exclude, invalid, label }: { airports: Airport[]; value: string; onChange: (code: string) => void; exclude?: string; invalid?: boolean; label: string }) {
  return (
    <Select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid}>
      <option value="">{label}</option>
      {airports
        .filter((a) => a._id !== exclude)
        .map((a) => (
          <option key={a._id} value={a._id}>
            {a.name} ({a._id})
          </option>
        ))}
    </Select>
  );
}
