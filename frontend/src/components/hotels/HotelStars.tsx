import { Star } from "lucide-react";

/** Official star class (1-5), small and quiet. Not the guest rating. */
export function HotelStars({ value }: { value: number | null }) {
  if (!value) return null;
  return (
    <span role="img" className="inline-flex gap-0.5 text-ink-2" aria-label={`${value}-star hotel`}>
      {Array.from({ length: value }, (_, i) => (
        <Star key={i} size={12} strokeWidth={1.5} className="fill-current" />
      ))}
    </span>
  );
}

/** "4.6 · 23 ratings" or "No ratings yet". */
export function RatingText({ rating, count }: { rating: number | null; count: number }) {
  if (!rating || !count) return <span className="text-muted">No ratings yet</span>;
  return (
    <span>
      <span className="font-mono font-medium text-ink tabular-nums">{rating.toFixed(1)}</span>
      <span className="text-muted"> · {count} {count === 1 ? "rating" : "ratings"}</span>
    </span>
  );
}
