
"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { StarInput } from "@/components/reviews/Stars";
import { FadeIn } from "@/components/motion";
import { Alert, Button, ErrorState, Field, Spinner, Textarea, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApi } from "@/lib/use-api";

interface Reservation {
  id: string;
  reference: string | null;
  status: string;
  hotel: { id: string; name: string } | null;
  checkIn: string;
  checkOut: string;
  nights: number;
}

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** HTL-23: rate (1-5) and review a completed hotel stay, once per reservation. */
function ReviewForm() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data: booking, loading, error, reload } = useApi<Reservation>(`/hotel-bookings/${id}`);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rating) return setFormError("Choose a rating from 1 to 5 stars");
    setFormError(null);
    setSaving(true);
    try {
      await api.post(`/hotel-bookings/${id}/review`, { rating, ...(text.trim() ? { text: text.trim() } : {}) });
      toast("Thanks for your review");
      router.push(booking?.hotel ? `/hotels/${booking.hotel.id}/reviews` : "/bookings");
    } catch (err) {
      // e.g. the stay is not completed yet, or this reservation was already reviewed
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !booking) return <ErrorState message={error ?? "Reservation not found"} onRetry={reload} />;

  return (
    <FadeIn className="max-w-xl">
      <Link href="/bookings" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        My bookings
      </Link>
      <h1 className="mt-6 text-[28px] leading-tight font-medium tracking-[-0.01em]">Review your stay</h1>
      <p className="mt-2 text-[15px] text-ink-2">
        {booking.hotel?.name} · {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)}
        {booking.reference && <span className="ml-2 font-mono text-xs text-muted">{booking.reference}</span>}
      </p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        {formError && <Alert>{formError}</Alert>}
        <div>
          <p className="text-sm font-medium text-ink-2">Your rating</p>
          <div className="mt-2 flex items-center gap-3">
            <StarInput value={rating} onChange={setRating} />
            <span className="text-sm text-ink-2">{LABELS[rating]}</span>
          </div>
        </div>
        <Field label="Your review (optional)" hint={`${text.length}/1000`}>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5} placeholder="What was good, what could be better" />
        </Field>
        <div>
          <Button type="submit" loading={saving}>Submit review</Button>
        </div>
      </form>
    </FadeIn>
  );
}

export default function ReviewPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <ReviewForm />
      </Container>
    </RequireAuth>
  );
}
