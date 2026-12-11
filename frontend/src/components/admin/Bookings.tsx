"use client";

import { Ticket } from "lucide-react";
import { useState } from "react";
import { Alert, Badge, EmptyState, ErrorState, Field, Input, Pagination, Select, Spinner, statusTone } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Filters, Table, td } from "./shared";

interface AdminBooking {
  id: string;
  type: "flight" | "hotel";
  reference: string | null;
  status: string;
  user: { id: string; name: string; email: string } | null;
  provider: { id: string; name: string } | null;
  detail: string;
  dates: { start: string; end: string | null };
  amount: number;
  currency: string;
}

/** ACC-17: read-only list of every flight and hotel booking. */
export function Bookings() {
  const [f, setF] = useState({ type: "", status: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const badRange = !!(f.from && f.to && f.from > f.to);
  const { data, loading, error, reload } = useApi<Paginated<AdminBooking>>(badRange ? null : "/admin/bookings", {
    page, type: f.type || undefined, status: f.status || undefined, from: f.from || undefined, to: f.to || undefined,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setPage(1); setF({ ...f, [k]: e.target.value }); };

  return (
    <div>
      <Filters>
        <Field label="Type"><Select value={f.type} onChange={set("type")}><option value="">All</option><option value="flight">Flights</option><option value="hotel">Hotels</option></Select></Field>
        <Field label="Status">
          <Select value={f.status} onChange={set("status")}>
            <option value="">All</option>
            {["Pending Payment", "Confirmed", "Completed", "Expired", "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Travel from"><Input type="date" value={f.from} onChange={set("from")} /></Field>
        <Field label="Travel to"><Input type="date" value={f.to} onChange={set("to")} /></Field>
      </Filters>
      {badRange ? <Alert>“Travel from” must be on or before “Travel to”</Alert> : loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<Ticket size={24} strokeWidth={1.5} />} title="No bookings match" />
      ) : (
        <>
          <Table head={["Reference", "Traveler", "Booking", "Dates", "Status", "Amount"]}>
            {data.items.map((b) => (
              <tr key={b.id}>
                <td className={`${td} font-mono text-xs`}>{b.reference ?? "–"}</td>
                <td className={td}>{b.user ? <><p>{b.user.name}</p><p className="text-xs text-muted">{b.user.email}</p></> : <span className="text-muted">Deleted account</span>}</td>
                <td className={td}><p>{b.provider?.name ?? "–"}</p><p className="text-xs text-muted">{b.type === "flight" ? "Flight" : "Hotel"} · {b.detail}</p></td>
                <td className={`${td} whitespace-nowrap text-ink-2`}>{formatDate(b.dates.start)}{b.dates.end && b.dates.end !== b.dates.start ? ` – ${formatDate(b.dates.end)}` : ""}</td>
                <td className={td}><Badge tone={statusTone(b.status)}>{b.status}</Badge></td>
                <td className={`${td} text-right font-mono tabular-nums`}>{formatMoney(b.amount, b.currency)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
