"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert, Button, ConfirmModal, Field, Modal, Textarea, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { StarInput } from "./Stars";

/** HTL-23: the author edits or deletes their own review. */
export function OwnReviewActions({ review, onChanged }: { review: { id: string; rating: number; text?: string }; onChanged: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rating, setRating] = useState(review.rating);
  const [text, setText] = useState(review.text ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/reviews/${review.id}`, { rating, text: text.trim() });
      toast("Review updated");
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/reviews/${review.id}`);
      toast("Review deleted");
      setDeleting(false);
      onChanged();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="flex gap-1">
      <button aria-label="Edit my review" onClick={() => setEditing(true)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"><Pencil size={14} strokeWidth={1.5} /></button>
      <button aria-label="Delete my review" onClick={() => setDeleting(true)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit your review">
        <div className="grid gap-4">
          {error && <Alert>{error}</Alert>}
          <StarInput value={rating} onChange={setRating} />
          <Field label="Review" hint={`${text.length}/1000`}><Textarea rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <div className="flex justify-end gap-3"><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></div>
        </div>
      </Modal>
      <ConfirmModal open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} loading={busy} danger title="Delete your review?" message="Your rating no longer counts toward the hotel's average" confirmText="Delete" />
    </span>
  );
}
