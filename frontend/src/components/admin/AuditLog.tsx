"use client";

import { ScrollText } from "lucide-react";
import { useState } from "react";
import { Alert, EmptyState, ErrorState, Field, Input, Pagination, Select, Spinner } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Filters, Table, td } from "./shared";

interface Entry {
  id: string;
  action: string;
  admin: { id: string; name: string | null; email: string | null } | null;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

const ACTIONS: Record<string, string> = {
  "moderator.created": "Moderator created",
  "account.suspended": "Account suspended",
  "account.reactivated": "Account reactivated",
  "account.password_reset": "Password reset",
  "provider.deactivated": "Provider deactivated",
  "provider.reactivated": "Provider reactivated",
  "airline.created": "Airline created",
  "hotel.created": "Hotel created",
  "report.dismissed": "Report dismissed",
  "content.hidden": "Content hidden",
  "content.unhidden": "Content unhidden",
  "content.deleted": "Content deleted",
};

/** GEN-07: who did which admin action, when. */
export function AuditLog() {
  const [f, setF] = useState({ action: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const badRange = !!(f.from && f.to && f.from > f.to);
  const { data, loading, error, reload } = useApi<Paginated<Entry>>(badRange ? null : "/admin/audit-logs", { page, action: f.action || undefined, from: f.from || undefined, to: f.to || undefined });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setPage(1); setF({ ...f, [k]: e.target.value }); };

  return (
    <div>
      <Filters>
        <Field label="Action">
          <Select value={f.action} onChange={set("action")}>
            <option value="">All</option>
            {Object.entries(ACTIONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Field label="From"><Input type="date" value={f.from} onChange={set("from")} /></Field>
        <Field label="To"><Input type="date" value={f.to} onChange={set("to")} /></Field>
      </Filters>
      {badRange ? <Alert>“From” must be on or before “To”</Alert> : loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<ScrollText size={24} strokeWidth={1.5} />} title="No entries" />
      ) : (
        <>
          <Table head={["When", "Admin", "Action", "Target"]}>
            {data.items.map((e) => (
              <tr key={e.id}>
                <td className={`${td} whitespace-nowrap text-ink-2`}>{formatDateTime(e.createdAt)}</td>
                <td className={td}>{e.admin?.name ?? "–"}</td>
                <td className={td}>{ACTIONS[e.action] ?? e.action}</td>
                <td className={`${td} text-xs text-muted`}>{e.targetType ?? ""} <span className="font-mono">{e.targetId?.slice(-6) ?? ""}</span></td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
