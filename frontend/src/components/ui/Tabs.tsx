"use client";

import { motion } from "framer-motion";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

/**
 * Segmented control with a sliding pill (like iOS).
 * <Tabs value={tab} onChange={setTab} options={[{ value: "upcoming", label: "Upcoming" }, ...]} />
 */
export function Tabs<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  const id = useId();
  return (
    <div className={cn("inline-flex rounded-xl border border-line bg-surface p-1 shadow-soft", className)}>
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn("relative cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-colors", value === o.value ? "text-white" : "text-muted hover:text-ink")}>
          {value === o.value && <motion.span layoutId={`tab-${id}`} transition={spring} className="absolute inset-0 rounded-lg bg-brand-500" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
