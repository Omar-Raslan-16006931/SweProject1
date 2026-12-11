"use client";

import { useApi } from "@/lib/use-api";
import type { Paginated } from "@/lib/types";

function Stat({ label, path, query }: { label: string; path: string; query?: Record<string, string> }) {
  const { data, error } = useApi<Paginated<unknown>>(path, { page: 1, ...query });
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-2 font-mono text-[28px] leading-none font-medium tabular-nums">{error ? "–" : data ? data.total.toLocaleString() : "…"}</p>
    </div>
  );
}

/** Quick counts across the platform, from the admin list endpoints. */
export function Overview() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Travelers" path="/admin/accounts" query={{ role: "user" }} />
      <Stat label="Suspended accounts" path="/admin/accounts" query={{ status: "suspended" }} />
      <Stat label="Open reports" path="/admin/reports" query={{ status: "open" }} />
      <Stat label="Confirmed bookings" path="/admin/bookings" query={{ status: "Confirmed" }} />
      <Stat label="Flight bookings" path="/admin/bookings" query={{ type: "flight" }} />
      <Stat label="Hotel bookings" path="/admin/bookings" query={{ type: "hotel" }} />
      <Stat label="Airlines" path="/admin/airlines" />
      <Stat label="Hotels" path="/admin/hotels" />
    </div>
  );
}
