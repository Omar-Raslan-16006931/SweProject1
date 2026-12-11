"use client";

import { ImagePlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Select, Textarea, useToast } from "@/components/ui";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { api, ApiError, errorMessage } from "@/lib/api";

export interface EditablePost {
  id: string;
  title: string;
  body: string;
  tags: string[];
  status: "Draft" | "Published";
  images: { id: string; url: string }[];
  itinerary?: { id: string; title: string } | null;
}

const MAX_IMAGES = 5;

/** "Egypt, #history  food" -> ["egypt", "history", "food"] (lowercase, unique). */
export function parseTags(raw: string) {
  return [...new Set(raw.split(/[,\s]+/).map((t) => t.replace(/^#/, "").trim().toLowerCase()).filter(Boolean))];
}

/** BLG-01, BLG-03, BLG-04, BLG-08: write or edit a post, save as draft or publish, with up to 5 photos. */
export function PostEditor({ post }: { post?: EditablePost }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [tags, setTags] = useState(post?.tags.join(", ") ?? "");
  const [images, setImages] = useState(post?.images ?? []);
  const [itineraryId, setItineraryId] = useState(post?.itinerary?.id ?? "");
  const { data: mine } = useApi<Paginated<{ id: string; title: string; visibility: string; dayCount: number }>>("/itineraries", { page: 1 });
  const publicTrips = (mine?.items ?? []).filter((i) => i.visibility === "Public");
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"Draft" | "Published" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = (list: FileList | null) => {
    if (!list) return;
    const bad = Array.from(list).find((f) => !["image/jpeg", "image/png"].includes(f.type) || f.size > 5 * 1024 * 1024);
    if (bad) setError(`${bad.name}: only JPG or PNG up to 5 MB`);
    else if (images.length + files.length + list.length > MAX_IMAGES) setError(`A post can have at most ${MAX_IMAGES} photos`);
    else { setError(null); setFiles([...files, ...Array.from(list)]); }
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeSaved = async (imageId: string) => {
    if (!post) return;
    try {
      await api.del(`/posts/${post.id}/images/${imageId}`);
      setImages(images.filter((i) => i.id !== imageId));
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const save = async (status: "Draft" | "Published", e?: FormEvent) => {
    e?.preventDefault();
    const tagList = parseTags(tags);
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Give your post a title";
    else if (title.trim().length > 200) next.title = "200 characters at most";
    if (!body.trim()) next.body = "Write something first";
    if (tagList.length > 5) next.tags = "At most 5 tags";
    else if (tagList.some((t) => t.length > 30)) next.tags = "Each tag can have at most 30 characters";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(status);
    try {
      // BLG-13: a new post only sends an itinerary when one is chosen; an edit sends null to detach it
      const payload = { title: title.trim(), body: body.trim(), tags: tagList, status, ...(itineraryId ? { itineraryId } : post ? { itineraryId: null } : {}) };
      const saved = post ? await api.patch<{ id: string }>(`/posts/${post.id}`, payload) : await api.post<{ id: string }>("/posts", payload);
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append("images", f));
        try {
          await api.post(`/posts/${saved.id}/images`, fd);
        } catch (err) {
          toast(`Post saved, but photos failed: ${errorMessage(err)}`, "error");
        }
      }
      toast(status === "Published" ? "Post published" : "Draft saved");
      router.push(status === "Published" ? `/blog/${saved.id}` : "/blog/mine");
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setSaving(null);
    }
  };

  return (
    <form onSubmit={(e) => save("Published", e)} className="grid gap-5" noValidate>
      {error && <Alert>{error}</Alert>}
      <Field label="Title" error={errors.title} hint={`${title.length}/200`}>
        <Input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Three days in Cairo" invalid={!!errors.title} />
      </Field>
      <Field label="Story" error={errors.body}>
        <Textarea rows={14} maxLength={50000} value={body} onChange={(e) => setBody(e.target.value)} invalid={!!errors.body} />
      </Field>
      <Field label="Tags" error={errors.tags} hint="Up to 5, separated by commas">
        <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="egypt, history" invalid={!!errors.tags} />
      </Field>

      <Field label="Attach an itinerary" hint={publicTrips.length ? "Optional. Readers can open it and copy it" : "Optional. Make one of your itineraries public to attach it"}>
        <Select value={itineraryId} onChange={(e) => setItineraryId(e.target.value)}>
          <option value="">None</option>
          {post?.itinerary && !publicTrips.some((t) => t.id === post.itinerary!.id) && <option value={post.itinerary.id}>{post.itinerary.title}</option>}
          {publicTrips.map((t) => <option key={t.id} value={t.id}>{t.title} · {t.dayCount} days</option>)}
        </Select>
      </Field>

      <div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-ink-2">Photos</p>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
          {images.length + files.length < MAX_IMAGES && (
            <Button type="button" size="sm" variant="secondary" icon={<ImagePlus size={14} strokeWidth={1.5} />} onClick={() => fileRef.current?.click()}>Add photos</Button>
          )}
        </div>
        {images.length + files.length > 0 ? (
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {images.map((im) => (
              <div key={im.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Delete photo" onClick={() => removeSaved(im.id)} className="absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center rounded-md bg-surface/90 text-ink-2 hover:text-danger"><X size={14} strokeWidth={1.5} /></button>
              </div>
            ))}
            {files.map((f, i) => (
              <div key={`${f.name}-${i}`} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-dashed border-line bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover opacity-80" />
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center rounded-md bg-surface/90 text-ink-2 hover:text-danger"><X size={14} strokeWidth={1.5} /></button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">JPG or PNG, up to 5 MB each</p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button type="button" variant="secondary" loading={saving === "Draft"} disabled={!!saving} onClick={() => save("Draft")}>{post?.status === "Published" ? "Move to drafts" : "Save draft"}</Button>
        <Button type="submit" loading={saving === "Published"} disabled={!!saving}>{post?.status === "Published" ? "Save" : "Publish"}</Button>
      </div>
    </form>
  );
}
