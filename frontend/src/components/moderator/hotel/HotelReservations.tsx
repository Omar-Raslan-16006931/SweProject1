"use client";

import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { Badge, EmptyState, ErrorState, Field, Input, Pagination, Select, Spinner, statusTone } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Reservation {
  id: string;
  reference: string | null;
  guest: string;
  guestEmail: string | null;
  checkIn: string;
  checkOut: string;
  rooms: string[];
  guests: { adults: number; children: number };
  status: string;
  total: number;
  currency?: string;
}

/** HTL-09: reservations for my hotel, filtered by status and dates. */
export function HotelReservations({ hotelId }: { hotelId: string }) {
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<Reservation>>(`/hotels/${hotelId}/reservations`, { page, status: status || undefined, from: from || undefined, to: to || undefined });

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label="Status">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All</option>
            {["Confirmed", "Pending Payment", "Completed", "Cancelled", "Expired"].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Staying from"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></Field>
        <Field label="Until"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></Field>
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState icon={<CalendarDays size={24} strokeWidth={1.5} />} title="No reservations" message="Try other filters" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-normal">Guest</th>
                  <th className="px-5 py-3 font-normal">Stay</th>
                  <th className="px-5 py-3 font-normal">Rooms</th>
                  <th className="px-5 py-3 font-normal">Guests</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                  <th className="px-5 py-3 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3">
                      <p>{r.guest}</p>
                      <p className="text-xs text-muted">{r.guestEmail ?? "Account deactivated"}{r.reference ? ` · ${r.reference}` : ""}</p>
                    </td>
                    <td className="px-5 py-3 text-ink-2">{formatDate(r.checkIn)} – {formatDate(r.checkOut)}</td>
                    <td className="px-5 py-3 font-mono text-xs">{r.rooms.join(", ")}</td>
                    <td className="px-5 py-3 text-ink-2">{r.guests.adults + r.guests.children}</td>
                    <td className="px-5 py-3"><Badge tone={statusTone(r.status)}>{r.status}</Badge></td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{formatMoney(r.total, r.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
