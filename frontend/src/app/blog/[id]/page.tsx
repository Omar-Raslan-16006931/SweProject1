import type { Metadata } from "next";
import { PostView, type Post } from "@/components/blog/PostView";
import { publicGet } from "@/lib/server-api";

/**
 * Rendering (REN): published posts are public and change rarely, so they are statically generated on the
 * first request and refreshed at most every 60 seconds (ISR). Likes, comments and author actions hydrate
 * on top with the visitor's session. Drafts and hidden posts are not public, so they fall back to the client view.
 */
export const revalidate = 60;

export function generateStaticParams() {
  return []; // nothing at build time; every post page is generated on its first visit, then cached
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await publicGet<Post>(`/posts/${id}`, revalidate);
  return post ? { title: `${post.title} · Travel Platform`, description: post.body.slice(0, 160) } : { title: "Blog · Travel Platform" };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initial = await publicGet<Post>(`/posts/${id}`, revalidate);
  return <PostView id={id} initial={initial} />;
}
