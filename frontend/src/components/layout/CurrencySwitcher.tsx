"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useCurrency } from "@/lib/currency";
import { spring } from "@/lib/motion";
import { useApi } from "@/lib/use-api";

interface Currency {
  _id: string;
  name: string;
}

/**
 * GEN-12, ACC-09: pick the currency prices and budgets are shown in.
 * Logged in: also saved as the user's preferred currency on the server.
 */
export function CurrencySwitcher() {
  const { currency, setCurrency } = useCurrency();
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const { data: currencies } = useApi<Currency[]>("/currencies");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const choose = async (code: string) => {
    setOpen(false);
    if (code === currency) return;
    const previous = currency;
    setCurrency(code);
    if (!user) return;
    try {
      await api.patch("/users/me", { preferredCurrency: code });
      await refreshUser();
    } catch (err) {
      setCurrency(previous);
      toast(errorMessage(err), "error");
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${currency}`}
        className="flex h-9 cursor-pointer items-center gap-1 font-mono text-sm text-ink-2 transition-colors hover:text-ink"
      >
        {currency}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="text-muted">
          <ChevronDown size={14} strokeWidth={1.5} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label="Currency"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2, transition: { duration: 0.12 } }}
            transition={spring}
            className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-line bg-surface p-1 shadow-float"
          >
            {(currencies ?? []).map((c) => (
              <li key={c._id}>
                <button
                  role="option"
                  aria-selected={c._id === currency}
                  onClick={() => void choose(c._id)}
                  className={cn("flex h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors hover:bg-raised", c._id === currency ? "text-ink" : "text-ink-2")}
                >
                  <span className="w-9 font-mono text-xs">{c._id}</span>
                  <span className="flex-1 truncate">{c.name}</span>
                  {c._id === currency && <Check size={16} strokeWidth={1.5} className="text-brand-600" />}
                </button>
              </li>
            ))}
            {!currencies && <li className="px-3 py-2 text-sm text-muted">Loading</li>}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
