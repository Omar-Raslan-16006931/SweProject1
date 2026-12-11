"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, Pagination, Select, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Filters } from "./shared";

interface Report {
  id: string;
  targetType: "post" | "comment" | "review" | "itinerary";
  targetId: string;
  target: { title?: string; body?: string; text?: string; rating?: number; postId?: string; hotelId?: string; hidden: boolean } | null;
  reason: string;
  status: "open" | "dismissed" | "hidden" | "deleted";
  reporter: { id: string; name: string; email: string } | null;
  createdAt: string;
}

type Action = "dismiss" | "hide" | "delete" | "unhide";

const link = (r: Report) => {
  if (!r.target) return null;
  if (r.targetType === "post") return `/blog/${r.targetId}`;
  if (r.targetType === "comment") return r.target.postId ? `/blog/${r.target.postId}` : null;
  if (r.targetType === "review") return r.target.hotelId ? `/hotels/${r.target.hotelId}/reviews` : null;
  return `/itineraries/public/${r.targetId}`;
};

/** GEN-09, GEN-10: review reported content, dismiss, hide, unhide or delete it. */
export function Reports() {
  const toast = useToast();
  const [status, setStatus] = useState("open");
  const [targetType, setTargetType] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<Report>>("/admin/reports", { page, status, targetType: targetType || undefined });
  const [pending, setPending] = useState<{ report: Report; action: Action } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!pending) return;
    const { report, action } = pending;
    setBusy(true);
    try {
      if (action === "unhide") await api.patch(`/admin/content/${report.targetType}/${report.targetId}/visibility`, { hidden: false });
      else await api.patch(`/admin/reports/${report.id}`, { action });
      toast({ dismiss: "Report dismissed", hide: "Content hidden", delete: "Content deleted", unhide: "Content visible again" }[action]);
      setPending(null);
      await reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const copy: Record<Action, { title: string; message: string; danger: boolean }> = {
    dismiss: { title: "Dismiss this report?", message: "The content stays as it is", danger: false },
    hide: { title: "Hide this content?", message: "Only its author and admins can still see it. You can unhide it later", danger: true },
    delete: { title: "Delete this content?", message: "It is removed for everyone. This cannot be undone", danger: true },
    unhide: { title: "Unhide this content?", message: "Everyone can see it again", danger: false },
  };

  return (
    <div>
      <Filters>
        <Field label="Status">
          <Select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
            {["open", "dismissed", "hidden", "deleted", "all"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </Select>
        </Field>
        <Field label="Content">
          <Select value={targetType} onChange={(e) => { setPage(1); setTargetType(e.target.value); }}>
            <option value="">All</option>
            {["post", "comment", "review", "itinerary"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}s</option>)}
          </Select>
        </Field>
      </Filters>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<ShieldCheck size={24} strokeWidth={1.5} />} title="Nothing to review" message="Reports from travelers show up here" />
      ) : (
        <>
          <ul className="grid gap-3">
            {data.items.map((r) => {
              const href = link(r);
              const preview = r.target?.title ?? r.target?.body ?? r.target?.text ?? "Content no longer exists";
              return (
                <li key={r.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge>{r.targetType}</Badge>
                    <Badge tone={r.status === "open" ? "warning" : "neutral"}>{r.status}</Badge>
                    {r.target?.hidden && <Badge tone="danger">Hidden</Badge>}
                    <span>Reported by {r.reporter?.name ?? "a deleted account"} · {timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="mt-3 line-clamp-3 text-[15px] wrap-anywhere">
                    {r.targetType === "review" && r.target?.rating ? <span className="font-mono">{r.target.rating}/5 · </span> : null}
                    {preview}
                  </p>
                  <p className="mt-2 text-sm text-ink-2">Reason: {r.reason}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {href && <Link href={href} className="mr-auto text-sm text-brand-700 hover:underline">Open</Link>}
                    {r.status === "open" && <Button size="sm" variant="ghost" onClick={() => setPending({ report: r, action: "dismiss" })}>Dismiss</Button>}
                    {r.status === "open" && r.target && (
                      <>
                        {!r.target.hidden && <Button size="sm" variant="secondary" onClick={() => setPending({ report: r, action: "hide" })}>Hide</Button>}
                        <Button size="sm" variant="danger" onClick={() => setPending({ report: r, action: "delete" })}>Delete</Button>
                      </>
                    )}
                    {r.target?.hidden && <Button size="sm" variant="secondary" onClick={() => setPending({ report: r, action: "unhide" })}>Unhide</Button>}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      {pending && <ConfirmModal open onClose={() => setPending(null)} onConfirm={run} loading={busy} danger={copy[pending.action].danger} title={copy[pending.action].title} message={copy[pending.action].message} confirmText={pending.action[0].toUpperCase() + pending.action.slice(1)} />}
    </div>
  );
}
