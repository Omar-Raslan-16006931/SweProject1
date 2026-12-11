"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Heart, Map as MapIcon, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ReportButton } from "@/components/blog/ReportButton";
import { Container } from "@/components/layout/Container";
import { FadeIn } from "@/components/motion";
import { Alert, Badge, Button, ButtonLink, ConfirmModal, ErrorState, Field, Spinner, Textarea, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, timeAgo } from "@/lib/format";
import { quick } from "@/lib/motion";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Comment {
  id: string;
  author: { id: string; name: string };
  body: string;
  createdAt: string;
  hidden?: boolean;
}

export interface Post {
  id: string;
  title: string;
  body: string;
  author: { id: string; name: string };
  date: string;
  status: "Draft" | "Published";
  hidden: boolean;
  tags: string[];
  images: { id: string; url: string }[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  itinerary?: { id: string; title: string; countries: string[]; dayCount: number; startDate: string; visible: boolean } | null;
  comments: Paginated<Comment>;
}

/** BLG-02, BLG-04 to BLG-07, GEN-09: read a post, like, comment, edit or delete my own, report others. */
/**
 * Renders a post. `initial` is the public copy the server rendered (ISR); the client then refetches
 * with the visitor's session for their like state, drafts and author actions.
 */
export function PostView({ id, initial }: { id: string; initial: Post | null }) {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const { data, setData: setPost, loading, error, reload } = useApi<Post>(`/posts/${id}`);
  const post = data ?? initial;
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [liking, setLiking] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [deleting, setDeleting] = useState<"post" | Comment | null>(null);
  const [busy, setBusy] = useState(false);

  const traveler = user?.role === "user";

  const toggleLike = async () => {
    if (!post || liking) return;
    setLiking(true);
    try {
      const res = post.likedByMe
        ? await api.del<{ liked: boolean; likeCount: number }>(`/posts/${id}/like`)
        : await api.post<{ liked: boolean; likeCount: number }>(`/posts/${id}/like`);
      setPost({ ...post, likedByMe: res.liked, likeCount: res.likeCount });
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setLiking(false);
    }
  };

  const sendComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!post || !comment.trim()) return;
    setSending(true);
    try {
      const created = await api.post<Comment>(`/posts/${id}/comments`, { body: comment.trim() });
      setPost({ ...post, commentCount: post.commentCount + 1, comments: { ...post.comments, items: [...post.comments.items, created], total: post.comments.total + 1 } });
      setComment("");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSending(false);
    }
  };

  const loadMore = async () => {
    if (!post) return;
    setMoreLoading(true);
    try {
      const next = await api.get<Paginated<Comment>>(`/posts/${id}/comments?page=${post.comments.page + 1}`);
      const seen = new Set(post.comments.items.map((c) => c.id));
      setPost({ ...post, comments: { ...next, items: [...post.comments.items, ...next.items.filter((c) => !seen.has(c.id))] } });
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setMoreLoading(false);
    }
  };

  const saveComment = async () => {
    if (!post || !editing) return;
    if (!editing.body.trim()) return toast("Comment cannot be empty", "error");
    setBusy(true);
    try {
      const res = await api.patch<{ body: string }>(`/comments/${editing.id}`, { body: editing.body.trim() });
      setPost({ ...post, comments: { ...post.comments, items: post.comments.items.map((c) => (c.id === editing.id ? { ...c, body: res.body } : c)) } });
      setEditing(null);
      toast("Comment updated");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!post || !deleting) return;
    setBusy(true);
    try {
      if (deleting === "post") {
        await api.del(`/posts/${id}`);
        toast("Post deleted");
        router.push("/blog/mine");
        return;
      }
      await api.del(`/comments/${deleting.id}`);
      setPost({ ...post, commentCount: Math.max(0, post.commentCount - 1), comments: { ...post.comments, total: Math.max(0, post.comments.total - 1), items: post.comments.items.filter((c) => c.id !== deleting.id) } });
      toast("Comment deleted");
      setDeleting(null);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !post) return <Spinner className="py-32" />;
  if (!post) return <ErrorState message={error ?? "Post not found"} onRetry={reload} />;

  const mine = user?.id === post.author.id;
  const published = post.status === "Published";

  return (
    <Container className="py-12">
      <FadeIn className="mx-auto max-w-2xl">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Blog
        </Link>

        {(!published || post.hidden) && (
          <div className="mt-6">
            <Alert tone="info">{post.hidden ? "A moderator hid this post. Only you and admins can see it" : "This is a draft. Only you can see it"}</Alert>
          </div>
        )}

        <h1 className="mt-6 text-[36px] leading-[1.1] font-medium tracking-[-0.02em] text-balance wrap-anywhere">{post.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
          <span><Link href={`/blog/authors/${post.author.id}`} className="text-ink-2 hover:underline">{post.author.name}</Link> · {formatDate(post.date)}</span>
          {!published && <Badge>Draft</Badge>}
          {mine && (
            <span className="ml-auto flex gap-2">
              <ButtonLink href={`/blog/${post.id}/edit`} size="sm" variant="secondary" icon={<Pencil size={14} strokeWidth={1.5} />}>Edit</ButtonLink>
              <Button size="sm" variant="ghost" aria-label="Delete post" onClick={() => setDeleting("post")}><Trash2 size={14} strokeWidth={1.5} /></Button>
            </span>
          )}
          {!mine && published && <span className="ml-auto"><ReportButton targetType="post" targetId={post.id} ownerId={post.author.id} /></span>}
        </div>

        {post.images.length > 0 && (
          <div className="mt-8 grid gap-3">
            {post.images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={img.id} src={img.url} alt="" className="w-full rounded-2xl border border-line object-cover" />
            ))}
          </div>
        )}

        <div className="mt-8 text-[16px] leading-[1.75] wrap-anywhere whitespace-pre-line text-ink">{post.body}</div>

        {post.itinerary && (
          <Link href={post.itinerary.visible ? `/itineraries/public/${post.itinerary.id}` : `/itineraries/${post.itinerary.id}`} className="mt-8 flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:bg-raised/40">
            <MapIcon size={20} strokeWidth={1.5} className="text-brand-600" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted">Itinerary from this trip{post.itinerary.visible ? "" : " · only you can see it (private or hidden)"}</span>
              <span className="block text-[15px] font-medium wrap-anywhere">{post.itinerary.title}</span>
              <span className="block text-xs text-ink-2">{post.itinerary.countries.join(" · ")} · {post.itinerary.dayCount} days</span>
            </span>
          </Link>
        )}

        {post.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-md bg-raised px-2 py-0.5 text-xs text-ink-2 hover:text-ink">#{t}</Link>
            ))}
          </div>
        )}

        {published && (
          <>
            <div className="mt-8 flex items-center gap-3 border-y border-line py-4">
              <motion.button
                whileTap={{ scale: 0.9 }}
                transition={quick}
                onClick={traveler ? toggleLike : undefined}
                disabled={!traveler || liking}
                aria-pressed={post.likedByMe}
                className="flex cursor-pointer items-center gap-2 text-sm text-ink-2 transition-colors hover:text-ink disabled:cursor-default"
              >
                <Heart size={18} strokeWidth={1.5} aria-hidden className={post.likedByMe ? "fill-danger text-danger" : ""} />
                <span className="sr-only">{post.likedByMe ? "Remove like" : "Like"}</span>
                <span className="font-mono tabular-nums">{post.likeCount}</span>
              </motion.button>
              {!user && (
                <span className="text-sm text-muted">
                  <Link href={`/login?next=/blog/${post.id}`} className="text-brand-700 underline underline-offset-4 hover:text-brand-600">Log in</Link> to like and comment
                </span>
              )}
            </div>

            <section className="mt-10">
              <h2 className="text-lg font-medium">
                Comments <span className="font-mono text-sm text-muted tabular-nums">{post.commentCount}</span>
              </h2>

              {post.comments.items.length === 0 ? (
                <p className="mt-4 text-sm text-ink-2">No comments yet</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {post.comments.items.map((c) => (
                    <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="py-4">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-ink">{c.author.name}</span>
                        <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span>
                        {c.hidden && <Badge tone="danger">Hidden</Badge>}
                        <span className="ml-auto flex items-center gap-1">
                          {user?.id === c.author.id ? (
                            <>
                              <button aria-label="Edit comment" onClick={() => setEditing({ id: c.id, body: c.body })} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"><Pencil size={14} strokeWidth={1.5} /></button>
                              <button aria-label="Delete comment" onClick={() => setDeleting(c)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>
                            </>
                          ) : (
                            <ReportButton compact targetType="comment" targetId={c.id} ownerId={c.author.id} />
                          )}
                        </span>
                      </div>
                      {editing?.id === c.id ? (
                        <div className="mt-2 grid gap-2">
                          <Textarea autoFocus rows={3} maxLength={500} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
                          <div className="flex gap-2">
                            <Button size="sm" loading={busy} onClick={saveComment}>Save</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 text-[15px] leading-relaxed wrap-anywhere whitespace-pre-line text-ink-2">{c.body}</p>
                      )}
                    </motion.li>
                  ))}
                </ul>
              )}

              {post.comments.page < post.comments.totalPages && (
                <Button variant="secondary" size="sm" className="mt-2" loading={moreLoading} onClick={loadMore}>Show more comments</Button>
              )}

              {traveler && (
                <form onSubmit={sendComment} className="mt-6 flex flex-col gap-3">
                  <Field label="Add a comment" hint={`${comment.length}/500`}>
                    <Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3} />
                  </Field>
                  <div>
                    <Button type="submit" loading={sending} disabled={!comment.trim()}>Post comment</Button>
                  </div>
                </form>
              )}
            </section>
          </>
        )}

        <ConfirmModal
          open={!!deleting}
          onClose={() => setDeleting(null)}
          onConfirm={confirmDelete}
          loading={busy}
          danger
          title={deleting === "post" ? "Delete this post?" : "Delete this comment?"}
          message={deleting === "post" ? "Its comments, likes and photos are deleted too" : "This cannot be undone"}
          confirmText="Delete"
        />
      </FadeIn>
    </Container>
  );
}
