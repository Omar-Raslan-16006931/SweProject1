import type { Metadata } from "next";
import { AuthorView, type Author } from "@/components/blog/AuthorView";
import { publicGet } from "@/lib/server-api";

/** Rendering (REN): public author pages are static and refreshed at most every 60 seconds (ISR). */
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const author = await publicGet<Author>(`/authors/${id}`, revalidate);
  return { title: author ? `${author.name} · Travel Platform` : "Author · Travel Platform" };
}

export default async function AuthorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initial = await publicGet<Author>(`/authors/${id}`, revalidate);
  return <AuthorView id={id} initial={initial} />;
}
