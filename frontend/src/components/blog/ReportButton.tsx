"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { Alert, Button, Field, Modal, Textarea, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type ReportTarget = "post" | "comment" | "review" | "itinerary";

/** GEN-09: report content with a reason. Only signed-in travelers, never on their own content. */
export function ReportButton({ targetType, targetId, ownerId, compact }: { targetType: ReportTarget; targetId: string; ownerId?: string; compact?: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (!user || user.role !== "user" || user.id === ownerId) return null;

  const send = async () => {
    if (!reason.trim()) return setError("Tell us what is wrong");
    setSending(true);
    setError(null);
    try {
      await api.post("/reports", { targetType, targetId, reason: reason.trim() });
      toast("Thanks, a moderator will review it");
      setOpen(false);
      setReason("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`Report ${targetType}`} className="flex cursor-pointer items-center gap-1 text-xs text-muted transition-colors hover:text-danger">
        <Flag size={14} strokeWidth={1.5} />
        {!compact && "Report"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Report this ${targetType}`}>
        <div className="grid gap-4">
          {error && <Alert>{error}</Alert>}
          <Field label="Reason" hint={`${reason.length}/500`}>
            <Textarea autoFocus rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Spam, offensive or misleading" />
          </Field>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={sending} onClick={send}>Send report</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
