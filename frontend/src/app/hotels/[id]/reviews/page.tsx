
"use client";

import { ArrowLeft, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { Stars } from "@/components/reviews/Stars";
import { Stagger } from "@/components/motion";
import { Card, EmptyState, ErrorState, Pagination, Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ReportButton } from "@/components/blog/ReportButton";
import { OwnReviewActions } from "@/components/reviews/OwnReviewActions";
import { useAuth } from "@/lib/auth";

interface Review {
  id: string;
  author: { id: string; name: string | null };
  rating: number;
  text?: string;
  reply?: { text: string; repliedAt: string } | null;
  createdAt: string;
}

interface HotelReviews extends Paginated<Review> {
  hotelId: string;
  averageRating: number | null;
  ratingsCount: number;
}

/** HTL-24: a hotel's average rating, number of ratings and all reviews, newest first. */
export default function HotelReviewsPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState(1);
  const { user } = useAuth();
  const { data: hotel } = useApi<{ name: string }>(`/hotels/${id}`);
  const { data, loading, error, reload } = useApi<HotelReviews>(`/hotels/${id}/reviews`, { page });

  return (
    <Container className="py-12">
      <div className="max-w-3xl">
        <Link href={`/hotels/${id}`} className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.5} />
          {hotel?.name ?? "Hotel"}
        </Link>
        <h1 className="mt-6 text-[28px] leading-tight font-medium tracking-[-0.01em]">Guest reviews</h1>

        {loading && !data ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data ? (
          <>
            <div className="mt-6 flex items-end gap-4 border-b border-line pb-8">
              <span className="font-mono text-[44px] leading-none font-medium tabular-nums">{data.averageRating ? data.averageRating.toFixed(1) : "–"}</span>
              <div className="pb-1">
                <Stars value={data.averageRating ?? 0} />
                <p className="mt-1 text-sm text-ink-2">
                  {data.ratingsCount} {data.ratingsCount === 1 ? "rating" : "ratings"}
                </p>
              </div>
            </div>

            {!data.items.length ? (
              <EmptyState icon={<MessageSquareText size={24} strokeWidth={1.5} />} title="No reviews yet" message="Guests can review the hotel after their stay is completed" />
            ) : (
              <>
                <Stagger className="mt-8 grid gap-3">
                  {data.items.map((r) => (
                    <Card key={r.id} className="p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Stars value={r.rating} size={14} />
                        <span className="text-xs text-muted">{formatDate(r.createdAt)}</span>
                      </div>
                      {r.text && <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-ink">{r.text}</p>}
                      {r.reply && (
                        <div className="mt-4 border-l-2 border-brand-100 pl-4">
                          <p className="text-xs text-muted">Reply from {hotel?.name ?? "the hotel"} · {formatDate(r.reply.repliedAt)}</p>
                          <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-2 wrap-anywhere">{r.reply.text}</p>
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <p className="text-sm text-ink-2">{r.author.name ?? "Guest"}</p>
                        {user?.id === r.author.id ? <OwnReviewActions review={r} onChanged={reload} /> : <ReportButton targetType="review" targetId={r.id} ownerId={r.author.id} />}
                      </div>
                    </Card>
                  ))}
                </Stagger>
                <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
              </>
            )}
          </>
        ) : null}
      </div>
    </Container>
  );
}
