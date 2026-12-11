"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import {
  Children, Fragment, forwardRef, isValidElement, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState,
  type KeyboardEvent, type ReactElement, type ReactNode, type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

interface Opt { value: string; label: string; disabled: boolean }

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

/** Reads <option> elements out of the children (arrays and fragments included). */
function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean; hidden?: boolean }>;
    if (el.type === Fragment) { out.push(...readOptions(el.props.children)); return; }
    if (el.type !== "option" || el.props.hidden) return;
    const label = textOf(el.props.children);
    out.push({ value: el.props.value !== undefined ? String(el.props.value) : label, label, disabled: !!el.props.disabled });
  });
  return out;
}

const control =
  "flex w-full items-center gap-2 rounded-[10px] border border-ink/15 bg-surface pl-3.5 pr-3 text-left text-[15px] text-ink " +
  "shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition-[border-color,box-shadow] cursor-pointer hover:border-ink/25 " +
  "peer-focus-visible:border-brand-600 peer-focus-visible:ring-3 peer-focus-visible:ring-brand-100";

/**
 * Custom dropdown with the same props as a native <select>:
 *
 * <Select value={x} onChange={(e) => setX(e.target.value)}><option value="a">A</option></Select>
 *
 * A visually hidden native <select> stays underneath as the real form control, so labels, keyboard,
 * screen readers and tests behave as before. The visible part is a button plus a floating list.
 */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, value, defaultValue, onChange, onKeyDown, onBlur, disabled, ...rest }, ref) {
    const native = useRef<HTMLSelectElement>(null);
    useImperativeHandle(ref, () => native.current as HTMLSelectElement);
    const options = readOptions(children);
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const [, force] = useState(0);
    const button = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null);

    const current = value !== undefined ? String(value) : native.current?.value ?? (defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? "");
    const selected = options.find((o) => o.value === current);

    const place = useCallback(() => {
      const r = button.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom;
      const up = below < 280 && r.top > below;
      setPos({ left: r.left, top: up ? r.top - 6 : r.bottom + 6, width: r.width, up });
    }, []);

    const show = () => {
      if (disabled) return;
      place();
      setActive(Math.max(0, options.findIndex((o) => o.value === current)));
      setOpen(true);
    };
    const hide = () => setOpen(false);

    /** Sets the native select and fires the same change event the page already listens to. */
    const choose = (o: Opt) => {
      if (o.disabled) return;
      const el = native.current;
      if (el) {
        el.value = o.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        force((n) => n + 1);
      }
      hide();
      el?.focus({ preventScroll: true });
    };

    useLayoutEffect(() => { if (open) place(); }, [open, place]);
    useEffect(() => {
      if (!open) return;
      const onDown = (e: MouseEvent) => {
        const t = e.target as Node;
        if (!button.current?.contains(t) && !list.current?.contains(t)) hide();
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
      if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }, [open, active]);

    const step = (from: number, dir: 1 | -1) => {
      for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (!options[i].disabled) return i;
      return from;
    };

    const keys = (e: KeyboardEvent<HTMLSelectElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      if (!open) {
        if (e.key === "Enter" || e.key === " " || (e.altKey && e.key === "ArrowDown")) { e.preventDefault(); show(); }
        return; // plain arrows change the value natively, like any select
      }
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => step(a, 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => step(a, -1)); }
      else if (e.key === "Home") { e.preventDefault(); setActive(step(-1, 1)); }
      else if (e.key === "End") { e.preventDefault(); setActive(step(options.length, -1)); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[active]) choose(options[active]); }
      else if (e.key === "Escape") { e.preventDefault(); hide(); }
      else if (e.key === "Tab") hide();
    };

    // A height class (e.g. h-9) sizes the visible box; everything else goes on the wrapper
    const height = className?.match(/(?:^|\s)(h-\d+)(?=\s|$)/)?.[1];
    const wrapperClass = height ? className?.replace(height, "") : className;

    return (
      <div className={cn("relative w-full", wrapperClass)}>
        <select
          ref={native}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          onKeyDown={keys}
          onBlur={(e) => { onBlur?.(e); if (!list.current?.contains(e.relatedTarget as Node)) hide(); }}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          className="peer sr-only"
          {...rest}
        >
          {children}
        </select>
        <button
          ref={button}
          type="button"
          tabIndex={-1}
          aria-hidden
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { native.current?.focus({ preventScroll: true }); if (open) hide(); else show(); }}
          className={cn(control, height ?? "h-11", open && "border-brand-600 ring-3 ring-brand-100", invalid && "border-danger", disabled && "cursor-not-allowed opacity-60")}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selected?.value && "text-muted")}>{selected?.label ?? ""}</span>
          <ChevronDown size={16} strokeWidth={1.75} className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>
        {typeof document !== "undefined" && createPortal(
          <AnimatePresence>
            {open && pos && (
              <motion.ul
                ref={list}
                id={listId}
                role="listbox"
                initial={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ left: pos.left, width: Math.max(pos.width, 180), ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }), transformOrigin: pos.up ? "bottom" : "top" }}
                className="fixed z-[100] max-h-72 overflow-auto rounded-xl border border-ink/10 bg-surface p-1 shadow-float"
              >
                {options.map((o, i) => {
                  const isSel = o.value === current;
                  return (
                    <li
                      key={`${o.value}-${i}`}
                      role="option"
                      aria-selected={isSel}
                      aria-disabled={o.disabled || undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => !o.disabled && setActive(i)}
                      onClick={() => choose(o)}
                      className={cn(
                        "flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[15px] text-ink",
                        i === active && !o.disabled && "bg-raised",
                        isSel && "font-medium text-brand-700",
                        o.disabled && "cursor-not-allowed text-muted opacity-60",
                      )}
                    >
                      <span className="min-w-0 flex-1">{o.label}</span>
                      {isSel && <Check size={15} strokeWidth={2} className="shrink-0" />}
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>,
          document.body,
        )}
      </div>
    );
  },
);
