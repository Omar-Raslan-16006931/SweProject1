"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { clock, dayShift, duration, type CabinClass, type Flight } from "@/lib/flights";
import { formatMoney } from "@/lib/format";
import { quick } from "@/lib/motion";

/**
 * One search result: route line, times, and one button per cabin.
 * `selected` is the cabin picked for this flight, if any.
 */
export function FlightCard({ flight, selected, onSelect, detailsHref }: { flight: Flight; selected?: CabinClass | null; onSelect: (cabin: CabinClass) => void; detailsHref: string }) {
  const shift = dayShift(flight.departure.localTime, flight.arrival.localTime);
  return (
    <Card className={cn("p-5 transition-colors sm:p-6", selected && "border-brand-600")}>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          {flight.airline?.name ?? "Airline"} · <span className="font-mono">{flight.flightNumber}</span>
        </span>
        <Link href={detailsHref} className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">Details</Link>
      </div>

      <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-4">
        <div>
          <p className="font-mono text-xl font-medium tabular-nums">{clock(flight.departure.localTime)}</p>
          <p className="font-mono text-xs text-muted">{flight.departure.airport}</p>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs text-muted">{duration(flight.durationMinutes)}</span>
          <span className="relative h-px w-full bg-ink/15">
            <span className="absolute -top-[3px] left-0 size-[7px] rounded-full bg-ink" />
            <span className="absolute -top-[3px] right-0 size-[7px] rounded-full bg-brand-600" />
          </span>
          <span className="text-xs text-muted">Nonstop</span>
        </div>
        <div className="text-right">
          <p className="font-mono text-xl font-medium tabular-nums">
            {clock(flight.arrival.localTime)}
            {shift > 0 && <sup className="ml-0.5 text-xs text-muted">+{shift}</sup>}
          </p>
          <p className="font-mono text-xs text-muted">{flight.arrival.airport}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {flight.cabins.map((c) => {
          const isOn = selected === c.class;
          return (
            <motion.button
              key={c.id}
              type="button"
              whileTap={{ scale: 0.98 }}
              transition={quick}
              onClick={() => onSelect(c.class)}
              aria-pressed={isOn}
              className={cn(
                "flex cursor-pointer flex-col items-start rounded-[10px] border px-3.5 py-2.5 text-left transition-colors",
                isOn ? "border-brand-600 bg-brand-50" : "border-line hover:border-ink/20 hover:bg-raised/60",
              )}
            >
              <span className="flex w-full items-center justify-between text-xs text-ink-2">
                {c.class}
                {isOn && <Check size={14} strokeWidth={1.5} className="text-brand-600" />}
              </span>
              <span className="mt-0.5 font-mono text-[15px] font-medium tabular-nums">{formatMoney(c.totalFareForPassengers ?? c.price)}</span>
              <span className="text-xs text-muted">
                {c.seatsRemaining <= 5 ? `${c.seatsRemaining} seats left` : `${c.freeBags} free ${c.freeBags === 1 ? "bag" : "bags"}`}
              </span>
            </motion.button>
          );
        })}
      </div>
    </Card>
  );
}
