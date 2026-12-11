"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
const parse = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? { y: +v.slice(0, 4), m: +v.slice(5, 7) - 1 } : null);
const pretty = (v: string) => { const p = parse(v); return p ? `${+v.slice(8, 10)} ${MONTHS[p.m]} ${p.y}` : ""; };

/** Sets the input's value the way typing would, so React's onChange fires as usual. */
function setNativeValue(el: HTMLInputElement, v: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { controlClass?: string };

/**
 * Date field with a calendar popup. The real <input type="date"> stays, so typing, labels,
 * min/max, forms and tests work as before; the browser's own picker is replaced by ours.
 */
export const DateInput = forwardRef<HTMLInputElement, Props>(function DateInput({ className, controlClass, value, min, max, disabled, required, onClick, onKeyDown, ...rest }, ref) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current as HTMLInputElement);
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() }; });
  const [focus, setFocus] = useState<string | null>(null);
  // Only move focus into the calendar when it was opened from the keyboard or the icon, not while typing
  const [grab, setGrab] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; up: boolean } | null>(null);

  const current = typeof value === "string" ? value : input.current?.value ?? "";
  const minS = typeof min === "string" && min ? min.slice(0, 10) : undefined;
  const maxS = typeof max === "string" && max ? max.slice(0, 10) : undefined;
  const allowed = (d: string) => (!minS || d >= minS) && (!maxS || d <= maxS);

  const place = useCallback(() => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const up = below < 360 && r.top > below;
    const left = Math.min(r.left, window.innerWidth - 300 - 8);
    setPos({ left: Math.max(8, left), top: up ? r.top - 6 : r.bottom + 6, up });
  }, []);

  const show = (takeFocus: boolean) => {
    if (disabled || rest.readOnly) return;
    const start = parse(current) ?? parse(minS) ?? parse(todayIso())!;
    setView(start);
    setFocus(current || (minS && minS > todayIso() ? minS : todayIso()));
    setGrab(takeFocus);
    place();
    setOpen(true);
  };
  const hide = () => setOpen(false);

  const pick = (d: string) => {
    if (!allowed(d) || !input.current) return;
    setNativeValue(input.current, d);
    hide();
    input.current.focus({ preventScroll: true });
  };

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!wrap.current?.contains(t) && !pop.current?.contains(t)) hide();
    };
    const onMove = () => place();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);
  useEffect(() => {
    if (open && grab) pop.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus({ preventScroll: true });
  }, [open, grab, focus, view]);

  const moveFocus = (days: number) => {
    const base = focus ?? todayIso();
    const d = new Date(`${base}T00:00:00`);
    d.setDate(d.getDate() + days);
    const next = iso(d.getFullYear(), d.getMonth(), d.getDate());
    setGrab(true);
    setFocus(next);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };
  const shiftMonth = (n: number) => setView((v) => { const d = new Date(v.y, v.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  // 6 weeks starting on Monday
  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(view.y, view.m, 1 - lead + i); return { s: iso(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === view.m }; });
  const today = todayIso();

  return (
    <div ref={wrap} className={cn("relative w-full", className)}>
      <input
        ref={input}
        type="date"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        required={required}
        onClick={(e) => { onClick?.(e); if (!open) show(false); }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if ((e.altKey && e.key === "ArrowDown") || e.key === "F4") { e.preventDefault(); show(true); }
          if (e.key === "Escape" && open) { e.preventDefault(); hide(); }
        }}
        {...rest}
        className={cn(
          "date-input h-11 w-full rounded-[10px] border border-ink/15 bg-surface pl-3.5 pr-10 text-[15px] text-ink shadow-[0_1px_2px_rgb(16_24_40/0.05)]",
          "transition-[border-color,box-shadow] outline-none hover:border-ink/25 focus:border-brand-600 focus:ring-3 focus:ring-brand-100 disabled:opacity-60",
          open && "border-brand-600 ring-3 ring-brand-100",
          !current && "text-muted",
          controlClass,
        )}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Open calendar"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? hide() : show(true))}
        className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:text-ink disabled:cursor-not-allowed"
      >
        <CalendarDays size={17} strokeWidth={1.6} />
      </button>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div
              ref={pop}
              role="dialog"
              aria-label="Choose a date"
              initial={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              style={{ left: pos.left, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }), transformOrigin: pos.up ? "bottom left" : "top left" }}
              className="fixed z-[100] w-[300px] rounded-2xl border border-ink/10 bg-surface p-3 shadow-float"
              onKeyDown={(e) => {
                const k: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
                if (k[e.key]) { e.preventDefault(); moveFocus(k[e.key]); }
                else if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); shiftMonth(e.key === "PageUp" ? -1 : 1); }
                else if (e.key === "Escape") { e.preventDefault(); hide(); input.current?.focus({ preventScroll: true }); }
              }}
            >
              <div className="mb-2 flex items-center justify-between">
                <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-2 hover:bg-raised hover:text-ink">
                  <ChevronLeft size={17} strokeWidth={1.75} />
                </button>
                <span className="text-sm font-medium text-ink" aria-live="polite">{MONTHS[view.m]} {view.y}</span>
                <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-2 hover:bg-raised hover:text-ink">
                  <ChevronRight size={17} strokeWidth={1.75} />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {DAYS.map((d) => <span key={d} className="pb-1 text-xs font-medium text-muted">{d}</span>)}
                {cells.map((c) => {
                  const ok = allowed(c.s);
                  const sel = c.s === current;
                  return (
                    <button
                      key={c.s}
                      type="button"
                      data-day={c.s}
                      tabIndex={c.s === focus ? 0 : -1}
                      disabled={!ok}
                      aria-label={pretty(c.s)}
                      aria-pressed={sel}
                      onClick={() => pick(c.s)}
                      className={cn(
                        "relative mx-auto flex size-9 cursor-pointer items-center justify-center rounded-lg font-mono text-[13px] tabular-nums transition-colors outline-none",
                        c.inMonth ? "text-ink" : "text-muted/70",
                        ok && !sel && "hover:bg-raised focus-visible:ring-2 focus-visible:ring-brand-600",
                        sel && "bg-brand-600 font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.2)]",
                        !ok && "cursor-not-allowed text-muted/40 line-through decoration-muted/30",
                      )}
                    >
                      {c.day}
                      {c.s === today && !sel && <span className="absolute bottom-1 size-1 rounded-full bg-brand-600" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
                <button type="button" disabled={!allowed(today)} onClick={() => pick(today)} className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40">
                  Today
                </button>
                {!required && current && (
                  <button type="button" onClick={() => { if (input.current) setNativeValue(input.current, ""); hide(); }} className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm text-ink-2 hover:bg-raised hover:text-ink">
                    Clear
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
});
