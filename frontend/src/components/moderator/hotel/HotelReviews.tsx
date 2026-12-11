"use client";

import { MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Stars } from "@/components/reviews/Stars";
import { Alert, Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, Pagination, Spinner, Textarea, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Review {
  id: string;
  author: { id: string; name: string | null };
  rating: number;
  text?: string;
  hidden?: boolean;
  reply?: { text: string; repliedAt: string } | null;
  createdAt: string;
}

/** HTL-26 (bonus): the hotel moderator reads reviews and replies publicly. */
export function HotelReviews({ hotelId }: { hotelId: string }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, setData, loading, error, reload } = useApi<Paginated<Review> & { averageRating: number | null; ratingsCount: number }>(`/hotels/${hotelId}/reviews`, { page });
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const replace = (r: Review) => data && setData({ ...data, items: data.items.map((x) => (x.id === r.id ? r : x)) });

  const save = async () => {
    if (!editing) return;
    if (!editing.text.trim()) return setFormError("Write a reply first");
    setBusy(true);
    setFormError(null);
    try {
      replace(await api.put<Review>(`/reviews/${editing.id}/reply`, { text: editing.text.trim() }));
      toast("Reply published");
      setEditing(null);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      replace(await api.del<Review>(`/reviews/${removing}/reply`));
      toast("Reply removed");
      setRemoving(null);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? "Could not load reviews"} onRetry={reload} />;
  if (!data.items.length) return <EmptyState icon={<MessageSquareText size={24} strokeWidth={1.5} />} title="No reviews yet" message="Guests can review after a completed stay" />;

  return (
    <div>
      <p className="mb-4 text-sm text-ink-2">
        Average <span className="font-mono text-ink">{data.averageRating ?? "–"}</span> from {data.ratingsCount} {data.ratingsCount === 1 ? "rating" : "ratings"}. Replies are public on the hotel&apos;s review page
      </p>
      <ul className="grid gap-3">
        {data.items.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Stars value={r.rating} size={14} />
              <span className="text-sm text-ink-2">{r.author.name ?? "Guest"}</span>
              <span className="text-xs text-muted">{formatDate(r.createdAt)}</span>
              {r.hidden && <Badge tone="danger">Hidden by an admin</Badge>}
            </div>
            {r.text && <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line wrap-anywhere">{r.text}</p>}

            {editing?.id === r.id ? (
              <div className="mt-4 grid gap-2">
                {formError && <Alert>{formError}</Alert>}
                <Field label="Your reply" hint={`${editing.text.length}/1000`}>
                  <Textarea autoFocus rows={3} maxLength={1000} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
                </Field>
                <div className="flex gap-2">
                  <Button size="sm" loading={busy} onClick={save}>Publish reply</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                </div>
              </div>
            ) : r.reply ? (
              <div className="mt-4 flex items-start gap-3 border-l-2 border-brand-100 pl-4">
                <div className="flex-1">
                  <p className="text-xs text-muted">Your reply · {formatDate(r.reply.repliedAt)}</p>
                  <p className="mt-1 text-sm whitespace-pre-line text-ink-2 wrap-anywhere">{r.reply.text}</p>
                </div>
                <button aria-label="Edit reply" onClick={() => { setFormError(null); setEditing({ id: r.id, text: r.reply!.text }); }} className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"><Pencil size={16} strokeWidth={1.5} /></button>
                <button aria-label="Remove reply" onClick={() => setRemoving(r.id)} className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"><Trash2 size={16} strokeWidth={1.5} /></button>
              </div>
            ) : (
              !r.hidden && <Button className="mt-3" size="sm" variant="secondary" onClick={() => { setFormError(null); setEditing({ id: r.id, text: "" }); }}>Reply</Button>
            )}
          </li>
        ))}
      </ul>
      <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} danger title="Remove your reply?" message="The review stays; only your reply is removed" confirmText="Remove" />
    </div>
  );
}
