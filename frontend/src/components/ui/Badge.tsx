import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-600",
  brand: "bg-brand-50 text-brand-700",
  success: "bg-green-50 text-green-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-700",
};

/** Small status pill: <Badge tone="success">Confirmed</Badge> */
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Picks a tone for the backend's booking/payment statuses. */
export function statusTone(status: string): Tone {
  const s = status.toLowerCase();
  if (["confirmed", "completed", "published", "succeeded", "refunded", "active"].some((k) => s.includes(k))) return "success";
  if (["pending", "draft", "processing", "held"].some((k) => s.includes(k))) return "warning";
  if (["cancel", "failed", "expired", "suspended", "hidden", "inactive"].some((k) => s.includes(k))) return "danger";
  return "neutral";
}
