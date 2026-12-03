"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** <Pagination page={page} totalPages={data.totalPages} onChange={setPage} /> */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  const btn = "inline-flex size-10 cursor-pointer items-center justify-center rounded-xl text-ink transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft size={18} />
      </button>
      <span className="px-3 text-sm text-muted">
        Page {page} of {totalPages}
      </span>
      <button className={btn} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
