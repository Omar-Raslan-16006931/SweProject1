"use client";

import { PostEditor } from "@/components/blog/PostEditor";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { PageHeader } from "@/components/ui";

export default function NewPostPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="max-w-3xl py-12">
        <PageHeader title="Write a post" subtitle="Share a trip, a tip or a story" />
        <PostEditor />
      </Container>
    </RequireAuth>
  );
}
