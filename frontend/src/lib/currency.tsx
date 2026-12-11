"use client";

import { PLATFORM_CURRENCY } from "./format";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./auth";

const STORAGE_KEY = "travel.currency";

interface CurrencyContextValue {
  /** Currency the user wants prices shown in, e.g. "USD", "EGP". */
  currency: string;
  setCurrency: (code: string) => void;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

/** Starts from the logged-in user's preferredCurrency, else the last choice saved in this browser, else the platform currency (EGP). */
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [currency, setCurrencyState] = useState(PLATFORM_CURRENCY);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked */
    }
    const next = user?.preferredCurrency ?? saved;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from user/storage once they are known
    if (next) setCurrencyState(next);
  }, [user?.preferredCurrency]);

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* storage blocked */
    }
  }, []);

  return <CurrencyContext.Provider value={{ currency, setCurrency }}>{children}</CurrencyContext.Provider>;
}

/** const { currency, setCurrency } = useCurrency(); */
export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used inside <CurrencyProvider>");
  return ctx;
}
