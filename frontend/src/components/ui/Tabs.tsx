"use client";

import { motion } from "framer-motion";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

/**
 * Segmented control with a sliding white thumb (like iOS).
 * <Tabs value={tab} onChange={setTab} options={[{ value: "upcoming", label: "Upcoming" }, ...]} />
 */
export function Tabs<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("inline-flex rounded-[10px] bg-raised p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("relative h-8 cursor-pointer rounded-md px-4 text-sm font-medium transition-colors", value === o.value ? "text-ink" : "text-ink-2 hover:text-ink")}
        >
          {value === o.value && <motion.span layoutId={`tab-${id}`} transition={spring} className="absolute inset-0 rounded-md bg-surface shadow-soft" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
