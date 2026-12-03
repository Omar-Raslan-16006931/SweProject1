"use client";

import { motion } from "framer-motion";
import { CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { softSpring } from "@/lib/motion";

/** Centered spinner for a loading page or section. */
export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <div className={cn("flex items-center justify-center py-16 text-muted", className)} role="status" aria-label={label}>
      <LoaderCircle size={26} className="animate-spin text-brand-500" />
    </div>
  );
}

/** Grey shimmering placeholder block: <Skeleton className="h-6 w-40" /> */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-slate-200/70", className)} />;
}

/** "Nothing here yet" message. Icon is a raw Lucide icon, nothing behind it. */
export function EmptyState({ title, message, icon, action }: { title: string; message?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="flex flex-col items-center py-16 text-center">
      <span className="mb-4 text-brand-400">{icon ?? <Inbox size={36} strokeWidth={1.5} />}</span>
      <h3 className="text-lg font-semibold">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-[15px] text-muted">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}

/** Error message with an optional retry button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <CircleAlert size={32} strokeWidth={1.5} className="mb-3 text-danger" />
      <p className="max-w-sm text-[15px] text-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 cursor-pointer text-sm font-medium text-brand-600 hover:underline">
          Try again
        </button>
      )}
    </div>
  );
}

/** Inline red alert box for form errors. */
export function Alert({ children, tone = "danger" }: { children: ReactNode; tone?: "danger" | "success" | "info" }) {
  const tones = {
    danger: "border-red-100 bg-red-50 text-red-700",
    success: "border-green-100 bg-green-50 text-green-700",
    info: "border-brand-100 bg-brand-50 text-brand-700",
  };
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </motion.div>
  );
}
