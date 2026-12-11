"use client";

import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Badge, ButtonLink, ConfirmModal, EmptyState, ErrorState, PageHeader, Pagination, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface MyPost {
  id: string;
  title: string;
  status: "Draft" | "Published";
  date: string;
  likeCount: number;
  commentCount: number;
  hidden: boolean;
}

/** BLG-03: my posts, drafts included, with edit and delete. */
function MyPosts() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<MyPost>>("/posts/mine", { page });
  const [deleting, setDeleting] = useState<MyPost | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/posts/${deleting.id}`);
      toast("Post deleted");
      setDeleting(null);
      await reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="My posts" subtitle="Drafts are only visible to you" action={<ButtonLink href="/blog/new" icon={<Plus size={16} strokeWidth={1.5} />}>Write</ButtonLink>} />
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState icon={<FileText size={24} strokeWidth={1.5} />} title="No posts yet" message="Write about a trip you took" action={<ButtonLink href="/blog/new">Write a post</ButtonLink>} />
      ) : (
        <>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {data.items.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                <Link href={`/blog/${p.id}`} className="min-w-0 flex-1 truncate text-[15px] font-medium hover:underline">{p.title}</Link>
                <Badge tone={p.status === "Published" ? "success" : "neutral"}>{p.status}</Badge>
                {p.hidden && <Badge tone="danger">Hidden</Badge>}
                <span className="text-xs text-muted">{formatDate(p.date)} · {p.likeCount} likes · {p.commentCount} comments</span>
                <Link href={`/blog/${p.id}/edit`} aria-label={`Edit ${p.title}`} className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"><Pencil size={16} strokeWidth={1.5} /></Link>
                <button onClick={() => setDeleting(p)} aria-label={`Delete ${p.title}`} className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"><Trash2 size={16} strokeWidth={1.5} /></button>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
      <ConfirmModal open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} danger title="Delete this post?" message="Its comments, likes and photos are deleted too" confirmText="Delete" />
    </>
  );
}

export default function MyPostsPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <MyPosts />
      </Container>
    </RequireAuth>
  );
}
