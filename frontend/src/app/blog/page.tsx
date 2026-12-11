"use client";

import { Heart, MessageCircle, PenLine, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { Stagger } from "@/components/motion";
import { ButtonLink, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface PostSummary {
  id: string;
  title: string;
  author: { id: string; name: string };
  date: string;
  excerpt: string;
  tags: string[];
  likeCount: number;
  commentCount: number;
  coverImage: string | null;
}

const icon = { size: 16, strokeWidth: 1.5 };

/** BLG-02, BLG-09: browse published posts, filter by tag, search by keyword. */
export default function BlogPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const { data, loading, error, reload } = useApi<Paginated<PostSummary>>("/posts", { page, q: q || undefined, tag: tag || undefined });
  const { user } = useAuth();

  // Tag links on posts open /blog?tag=x
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tag");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the URL once on mount
    if (t) setTag(t);
  }, []);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setTag("");
    setQ(search.trim());
  };

  const pickTag = (t: string) => {
    setPage(1);
    setQ("");
    setSearch("");
    setTag(t === tag ? "" : t);
  };

  return (
    <Container className="py-12">
      <PageHeader
        title="Blog"
        subtitle="Stories and tips from travelers"
        action={user?.role === "user" ? <div className="flex gap-2"><ButtonLink href="/blog/mine" variant="secondary">My posts</ButtonLink><ButtonLink href="/blog/new" icon={<PenLine {...icon} />}>Write</ButtonLink></div> : undefined}
      />

      <form onSubmit={onSearch} className="relative mb-6 max-w-md">
        <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search posts" aria-label="Search posts" className="pl-10" />
      </form>

      {tag && (
        <p className="mb-6 text-sm text-ink-2">
          Showing posts tagged <span className="font-medium text-ink">#{tag}</span>{" "}
          <button onClick={() => pickTag(tag)} className="cursor-pointer text-brand-700 underline underline-offset-4 hover:text-brand-600">Clear</button>
        </p>
      )}

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState title="No posts found" message={q || tag ? "Try another keyword or tag" : "Nobody has published a post yet"} />
      ) : (
        <>
          <Stagger className="grid gap-4 md:grid-cols-2">
            {data.items.map((post) => (
              <Card key={post.id} hover className="relative flex flex-col overflow-hidden">
                {post.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.coverImage} alt="" className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-xs text-muted">
                    {post.author.name} · {formatDate(post.date)}
                  </p>
                  <Link href={`/blog/${post.id}`} className="mt-2 text-lg font-medium text-ink after:absolute after:inset-0">
                    {post.title}
                  </Link>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">{post.excerpt}</p>
                  <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                    {post.tags.map((t) => (
                      <button key={t} onClick={() => pickTag(t)} className="cursor-pointer rounded-md bg-raised px-2 py-0.5 text-xs text-ink-2 transition-colors hover:text-ink">
                        #{t}
                      </button>
                    ))}
                  </div>
                  <div className="mt-auto flex gap-4 pt-5 font-mono text-xs text-muted tabular-nums">
                    <span className="flex items-center gap-1.5"><Heart {...icon} />{post.likeCount}</span>
                    <span className="flex items-center gap-1.5"><MessageCircle {...icon} />{post.commentCount}</span>
                  </div>
                </div>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </Container>
  );
}