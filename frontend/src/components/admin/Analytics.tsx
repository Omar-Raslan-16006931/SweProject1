"use client";

import { BarChart3 } from "lucide-react";
import { useState } from "react";
import { Alert, EmptyState, ErrorState, Field, Input, Spinner } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Table, td } from "./shared";

interface Row { id: string; name: string; active: boolean; bookings: number; cancelled: number; revenue: number; refunds: number; net: number; seats?: number; roomNights?: number; code?: string | null }
interface Analytics {
  from: string;
  to: string;
  currency: string;
  totals: { flightBookings: number; hotelBookings: number; revenue: number; refunds: number; net: number };
  airlines: Row[];
  hotels: Row[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** BON-01 (bonus): bookings and revenue per provider over a period. Bars are scaled to the best provider. */
export function Analytics() {
  const today = new Date();
  const [from, setFrom] = useState(iso(new Date(today.getTime() - 29 * 86400000)));
  const [to, setTo] = useState(iso(today));
  const bad = !!(from && to && from > to);
  const { data, loading, error, reload } = useApi<Analytics>(bad || !from || !to ? null : "/admin/analytics", { from, to });

  const section = (title: string, rows: Row[], kind: "airline" | "hotel") => {
    const max = Math.max(1, ...rows.map((r) => r.net));
    return (
      <section className="mt-8">
        <h3 className="mb-3 text-[15px] font-medium">{title}</h3>
        {!rows.length ? <p className="text-sm text-muted">No paid bookings in this period</p> : (
          <Table head={[kind === "airline" ? "Airline" : "Hotel", "Bookings", "Cancelled", kind === "airline" ? "Seats" : "Room nights", "Revenue", "Refunds", "Net", ""]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>{r.name}{r.code ? <span className="ml-1 font-mono text-xs text-muted">{r.code}</span> : null}{!r.active && <span className="ml-2 text-xs text-muted">(deactivated)</span>}</td>
                <td className={`${td} font-mono tabular-nums`}>{r.bookings}</td>
                <td className={`${td} font-mono tabular-nums`}>{r.cancelled}</td>
                <td className={`${td} font-mono tabular-nums`}>{kind === "airline" ? r.seats : r.roomNights}</td>
                <td className={`${td} font-mono tabular-nums`}>{formatMoney(r.revenue, data?.currency)}</td>
                <td className={`${td} font-mono tabular-nums text-ink-2`}>{r.refunds ? `-${formatMoney(r.refunds, data?.currency)}` : "–"}</td>
                <td className={`${td} font-mono tabular-nums`}>{formatMoney(r.net, data?.currency)}</td>
                <td className={`${td} w-40`}>
                  <div className="h-2 rounded-full bg-raised" aria-hidden>
                    <div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.max(0, (r.net / max) * 100)}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    );
  };

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-[180px_180px] sm:items-end">
        <Field label="Paid from"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Paid to"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <p className="mt-2 text-xs text-muted">Bookings count in the period they were paid; refunds in the period they were issued</p>
      {bad ? <div className="mt-4"><Alert>“Paid from” must be on or before “Paid to”</Alert></div> : loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data ? null : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Flight bookings", String(data.totals.flightBookings)],
              ["Hotel bookings", String(data.totals.hotelBookings)],
              ["Revenue", formatMoney(data.totals.revenue, data.currency)],
              ["Net after refunds", formatMoney(data.totals.net, data.currency)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-sm text-ink-2">{label}</p>
                <p className="mt-2 font-mono text-[24px] leading-none font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          {!data.airlines.length && !data.hotels.length ? (
            <div className="mt-8"><EmptyState icon={<BarChart3 size={24} strokeWidth={1.5} />} title="No paid bookings in this period" message="Try a wider date range" /></div>
          ) : (
            <>
              {section("Airlines", data.airlines, "airline")}
              {section("Hotels", data.hotels, "hotel")}
            </>
          )}
        </>
      )}
    </div>
  );
}
