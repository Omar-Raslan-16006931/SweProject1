"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** <Pagination page={page} totalPages={data.totalPages} onChange={setPage} /> */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  const btn = "inline-flex size-10 cursor-pointer items-center justify-center rounded-[10px] text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft size={16} strokeWidth={1.5} />
      </button>
      <span className="px-3 font-mono text-xs text-muted tabular-nums">
        Page {page} of {totalPages}
      </span>
      <button className={btn} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}
