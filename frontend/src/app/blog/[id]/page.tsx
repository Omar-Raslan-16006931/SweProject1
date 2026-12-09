"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Heart } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { FadeIn } from "@/components/motion";
import { Button, ErrorState, Field, Spinner, Textarea, useToast } from "@/components/ui";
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
}

interface Post {
  id: string;
  title: string;
  body: string;
  author: { id: string; name: string };
  date: string;
  tags: string[];
  images: { id: string; url: string }[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  comments: Paginated<Comment>;
}

/** BLG-02, BLG-05, BLG-06: read a post, like it and comment on it. */
export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const { data: post, setData: setPost, loading, error, reload } = useApi<Post>(`/posts/${id}`);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [liking, setLiking] = useState(false);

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
      setPost({
        ...post,
        commentCount: post.commentCount + 1,
        comments: { ...post.comments, items: [...post.comments.items, created], total: post.comments.total + 1 },
      });
      setComment("");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !post) return <ErrorState message={error ?? "Post not found"} onRetry={reload} />;

  return (
    <Container className="py-12">
      <FadeIn className="mx-auto max-w-2xl">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Blog
        </Link>

        <h1 className="mt-6 text-[36px] leading-[1.1] font-medium tracking-[-0.02em] text-balance">{post.title}</h1>
        <p className="mt-4 text-sm text-muted">
          <span className="text-ink-2">{post.author.name}</span> · {formatDate(post.date)}
        </p>

        {post.images.length > 0 && (
          <div className="mt-8 grid gap-3">
            {post.images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={img.id} src={img.url} alt="" className="w-full rounded-2xl border border-line object-cover" />
            ))}
          </div>
        )}

        <div className="mt-8 text-[16px] leading-[1.75] whitespace-pre-line text-ink">{post.body}</div>

        {post.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <span key={t} className="rounded-md bg-raised px-2 py-0.5 text-xs text-ink-2">#{t}</span>
            ))}
          </div>
        )}

        <div className="mt-8 flex items-center gap-3 border-y border-line py-4">
          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={quick}
            onClick={user ? toggleLike : undefined}
            disabled={!user || liking}
            aria-pressed={post.likedByMe}
            aria-label={post.likedByMe ? "Remove like" : "Like"}
            className="flex cursor-pointer items-center gap-2 text-sm text-ink-2 transition-colors hover:text-ink disabled:cursor-default"
          >
            <Heart size={18} strokeWidth={1.5} className={post.likedByMe ? "fill-danger text-danger" : ""} />
            <span className="font-mono tabular-nums">{post.likeCount}</span>
          </motion.button>
          {!user && (
            <span className="text-sm text-muted">
              <Link href={`/login?next=/blog/${post.id}`} className="text-brand-700 underline-offset-4 hover:underline">Log in</Link> to like and comment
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
                  <p className="text-sm">
                    <span className="font-medium text-ink">{c.author.name}</span>
                    <span className="ml-2 text-xs text-muted">{timeAgo(c.createdAt)}</span>
                  </p>
                  <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-line text-ink-2">{c.body}</p>
                </motion.li>
              ))}
            </ul>
          )}

          {user && (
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
      </FadeIn>
    </Container>
  );
}
