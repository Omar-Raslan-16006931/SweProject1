"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { FadeIn } from "@/components/motion";
import { Card, EmptyState, ErrorState, Pagination, Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

export interface Author {
  id: string;
  name: string;
  joinedAt: string;
  posts: Paginated<{ id: string; title: string; date: string; excerpt: string; likeCount: number; commentCount: number }>;
  publicItineraries: Paginated<{ id: string; title: string; countries: string[]; days: number; startDate: string }>;
}

/** BLG-10: an author's published posts and public itineraries. */
/** Author page. `initial` is the server-rendered first page (ISR); paging happens on the client. */
export function AuthorView({ id, initial }: { id: string; initial: Author | null }) {
  const [page, setPage] = useState(1);
  const [itPage, setItPage] = useState(1);
  const firstPage = page === 1 && itPage === 1;
  const { data: fetched, loading, error, reload } = useApi<Author>(firstPage && initial ? null : `/authors/${id}`, { page, itinerariesPage: itPage });
  const data = fetched ?? (firstPage ? initial : null);

  if (loading && !data) return <Spinner className="py-32" />;
  if (!data) return <Container className="py-12"><ErrorState message={error ?? "Author not found"} onRetry={reload} /></Container>;

  return (
    <Container className="py-12">
      <FadeIn>
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={16} strokeWidth={1.5} />Blog</Link>
        <h1 className="mt-6 text-[32px] leading-tight font-medium tracking-[-0.02em] wrap-anywhere">{data.name}</h1>
        <p className="mt-2 text-sm text-muted">Joined {formatDate(data.joinedAt)}</p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
          <section>
            <h2 className="text-lg font-medium">Posts <span className="font-mono text-sm text-muted">{data.posts.total}</span></h2>
            {!data.posts.items.length ? <EmptyState title="No posts yet" /> : (
              <div className="mt-4 grid gap-3">
                {data.posts.items.map((p) => (
                  <Card key={p.id} hover className="relative p-5">
                    <Link href={`/blog/${p.id}`} className="text-[16px] font-medium wrap-anywhere after:absolute after:inset-0">{p.title}</Link>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-2">{p.excerpt}</p>
                    <p className="mt-2 text-xs text-muted">{formatDate(p.date)} · {p.likeCount} likes · {p.commentCount} comments</p>
                  </Card>
                ))}
                <Pagination page={data.posts.page} totalPages={data.posts.totalPages} onChange={setPage} />
              </div>
            )}
          </section>
          <section>
            <h2 className="text-lg font-medium">Public itineraries <span className="font-mono text-sm text-muted">{data.publicItineraries.total}</span></h2>
            {!data.publicItineraries.items.length ? <p className="mt-4 text-sm text-muted">None shared yet</p> : (
              <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
                {data.publicItineraries.items.map((it) => (
                  <li key={it.id} className="px-5 py-3">
                    <Link href={`/itineraries/public/${it.id}`} className="text-[15px] wrap-anywhere hover:underline">{it.title}</Link>
                    <p className="text-xs text-muted">{it.countries.join(" · ")} · {it.days} days · {formatDate(it.startDate)}</p>
                  </li>
                ))}
              </ul>
            )}
            <Pagination page={data.publicItineraries.page} totalPages={data.publicItineraries.totalPages} onChange={setItPage} />
          </section>
        </div>
      </FadeIn>
    </Container>
  );
}
