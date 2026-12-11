"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { CurrencyProvider } from "@/lib/currency";

export function Providers({ children }: { children: ReactNode }) {
  return (
    // reducedMotion="user": respects the OS "reduce motion" setting automatically.
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CurrencyProvider>
          <ToastProvider>{children}</ToastProvider>
        </CurrencyProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
