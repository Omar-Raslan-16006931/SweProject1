"use client";

import { animate, createDrawable, createMotionPath, createScope, createTimer, cubicBezier, type Scope } from "animejs";
import { Plane } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const easeOut = cubicBezier(0.22, 1, 0.36, 1);
const HOLD_START = 9 * 60 + 42; // seconds left on the 10-minute seat hold

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const day = [
  { time: "09:30", name: "Al Fahidi historic district", cost: "Free" },
  { time: "13:00", name: "Lunch at the Creek", cost: "AED 120" },
  { time: "17:45", name: "Desert drive at sunset", cost: "AED 350" },
];

/**
 * Hero moment: a held boarding pass and one planned day, built in code.
 * anime.js draws the route, flies the plane along it once, and ticks the hold timer.
 */
export function TripPreview() {
  const root = useRef<HTMLDivElement>(null);
  const scope = useRef<Scope | null>(null);
  const [left, setLeft] = useState(HOLD_START);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    scope.current = createScope({ root: root.current! }).add(() => {
      if (!reduce) {
        animate(createDrawable(".route-line"), { draw: ["0 0", "0 1"], duration: 1400, delay: 350, ease: easeOut });
        animate(".route-plane", { ...createMotionPath(".route-guide"), opacity: [0, 1, 1, 0], duration: 1400, delay: 350, ease: easeOut });
        animate(".route-stop", { scale: [0, 1], duration: 400, delay: (_, i) => 300 + (i ?? 0) * 1100, ease: easeOut });
      }
      createTimer({
        duration: 1000,
        loop: true,
        onLoop: () => setLeft((s) => (s > 0 ? s - 1 : HOLD_START)),
      });
    });

    return () => scope.current?.revert();
  }, []);

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[460px] lg:mx-0 lg:ml-auto">
      {/* Boarding pass */}
      <div className="relative rounded-2xl border border-line bg-surface shadow-float">
        <div className="flex items-center justify-between px-6 pt-5 text-xs text-muted">
          <span>Fri 12 Dec · Economy · 1 adult</span>
          <span className="font-mono">EK 928</span>
        </div>

        <div className="grid grid-cols-[auto_1fr_auto] items-end gap-4 px-6 pt-4 pb-6">
          <div>
            <p className="font-mono text-[28px] leading-none font-medium tracking-tight">CAI</p>
            <p className="mt-2 text-sm text-ink-2">Cairo</p>
            <p className="font-mono text-sm text-ink tabular-nums">08:40</p>
          </div>

          <div className="relative -mb-1 h-16 self-center">
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              <path className="route-guide" d="M6 46 C 60 4, 140 4, 194 46" fill="none" stroke="none" />
              <path d="M6 46 C 60 4, 140 4, 194 46" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" className="text-ink/15" vectorEffect="non-scaling-stroke" />
              <path className="route-line text-brand-600" d="M6 46 C 60 4, 140 4, 194 46" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              <circle className="route-stop fill-ink" cx="6" cy="46" r="3" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
              <circle className="route-stop fill-brand-600" cx="194" cy="46" r="3" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
            </svg>
            <span className="route-plane absolute top-0 left-0 -mt-2 -ml-2 text-brand-600 opacity-0" aria-hidden="true">
              <Plane size={16} strokeWidth={1.5} className="rotate-45" />
            </span>
            <p className="absolute inset-x-0 bottom-0 text-center text-xs text-muted">3h 20m · nonstop</p>
          </div>

          <div className="text-right">
            <p className="font-mono text-[28px] leading-none font-medium tracking-tight">DXB</p>
            <p className="mt-2 text-sm text-ink-2">Dubai</p>
            <p className="font-mono text-sm text-ink tabular-nums">14:00</p>
          </div>
        </div>

        {/* perforation */}
        <div className="relative h-px">
          <span className="absolute -top-2.5 -left-2.5 size-5 rounded-full border border-line bg-canvas [clip-path:inset(0_0_0_50%)]" />
          <span className="absolute -top-2.5 -right-2.5 size-5 rounded-full border border-line bg-canvas [clip-path:inset(0_50%_0_0)]" />
          <div className="mx-6 border-t border-dashed border-ink/15" />
        </div>

        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs text-muted">Total</p>
            <p className="font-mono text-lg font-medium tabular-nums">EGP 9,840.00</p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 text-xs text-muted">
              <span className="size-1.5 rounded-full bg-success" />
              Seat held
            </p>
            <p className="font-mono text-lg font-medium text-ink tabular-nums" aria-label="Time left to pay">{formatClock(left)}</p>
          </div>
        </div>
      </div>

      {/* One planned day */}
      <div className="relative z-10 mt-3 ml-8 rounded-2xl border border-line bg-surface p-5 shadow-float sm:-mr-6 sm:ml-16">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium">Day 2 · Dubai</p>
          <p className="text-xs text-muted">Sat 13 Dec</p>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {day.map((a) => (
            <li key={a.time} className="flex items-center gap-4 py-2.5 text-sm">
              <span className="w-11 font-mono text-xs text-muted tabular-nums">{a.time}</span>
              <span className="flex-1 truncate text-ink">{a.name}</span>
              <span className="font-mono text-xs text-ink-2 tabular-nums">{a.cost}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-line pt-3 text-sm">
          <span className="text-ink-2">Day budget</span>
          <span className="font-mono tabular-nums">EGP 6,520.00</span>
        </div>
      </div>
    </div>
  );
}
