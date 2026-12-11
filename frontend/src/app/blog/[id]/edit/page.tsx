"use client";

import { useParams } from "next/navigation";
import { PostEditor, type EditablePost } from "@/components/blog/PostEditor";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { ErrorState, PageHeader, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";

function Edit() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi<EditablePost & { author: { id: string } }>(`/posts/${id}`);
  if (loading) return <Spinner className="py-32" />;
  if (error || !data) return <ErrorState message={error ?? "Post not found"} onRetry={reload} />;
  if (data.author.id !== user?.id) return <ErrorState message="You can only edit your own posts" />;
  return (
    <>
      <PageHeader title="Edit post" />
      <PostEditor post={data} />
    </>
  );
}

export default function EditPostPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="max-w-3xl py-12">
        <Edit />
      </Container>
    </RequireAuth>
  );
}
