"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** Live mm:ss until the hold expires. Calls onExpire once when it reaches zero. */
export function HoldTimer({ expiresAt, onExpire }: { expiresAt: string; onExpire?: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));

  useEffect(() => {
    const tick = () => {
      const s = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(id);
        onExpire?.();
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, onExpire]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className="flex items-center gap-2 text-sm" role="timer" aria-label={`${mm} minutes ${ss} seconds left to pay`}>
      <span className={cn("size-1.5 rounded-full", left > 60 ? "bg-success" : "bg-warning")} />
      <span className="text-ink-2">Held for</span>
      <span className={cn("font-mono font-medium tabular-nums", left <= 60 && "text-warning")}>
        {mm}:{ss}
      </span>
    </span>
  );
}
