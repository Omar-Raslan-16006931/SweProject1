"use client";

import { Minus, Plus } from "lucide-react";

/** Small - n + stepper used for passenger counts. */
export function Counter({ label, hint, value, min, max, onChange }: { label: string; hint: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = "flex size-9 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <p className="text-sm text-ink">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label.toLowerCase()}`}>
          <Minus size={14} strokeWidth={1.5} />
        </button>
        <span className="w-4 text-center font-mono text-sm tabular-nums" aria-live="polite">{value}</span>
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`More ${label.toLowerCase()}`}>
          <Plus size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
