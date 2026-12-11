"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Select, Textarea, useToast } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { Hotel } from "@/lib/hotels";

/** HTL-01, HTL-02: edit the hotel's public details and photos. */
export function HotelInfo({ hotel, onSaved }: { hotel: Hotel; onSaved: (h: Hotel) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: hotel.name, address: hotel.address, description: hotel.description ?? "", starClass: String(hotel.starClass ?? 3), amenities: hotel.amenities.join(", ") });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (!form.address.trim()) next.address = "Address is required";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const updated = await api.patch<Hotel>(`/hotels/${hotel.id}`, {
        name: form.name.trim(),
        address: form.address.trim(),
        description: form.description.trim(),
        starClass: Number(form.starClass),
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
      });
      onSaved(updated);
      toast("Hotel details saved");
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setPhotoError(null);
    const bad = Array.from(files).find((f) => !["image/jpeg", "image/png"].includes(f.type) || f.size > 5 * 1024 * 1024);
    if (bad) return setPhotoError(`${bad.name}: only JPG or PNG up to 5 MB`);
    if (hotel.photos.length + files.length > 5) return setPhotoError("A hotel can have at most 5 photos");
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("images", f));
    setUploading(true);
    try {
      await api.post(`/hotels/${hotel.id}/photos`, fd);
      onSaved(await api.get<Hotel>(`/hotels/${hotel.id}`));
      toast("Photos uploaded");
    } catch (err) {
      setPhotoError(errorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removePhoto = async (photoId: string) => {
    try {
      await api.del(`/hotels/${hotel.id}/photos/${photoId}`);
      onSaved({ ...hotel, photos: hotel.photos.filter((p) => p.id !== photoId) });
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="grid gap-4">
      <form onSubmit={save} className="grid gap-4 rounded-2xl border border-line bg-surface p-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Name" error={errors.name}><Input value={form.name} onChange={set("name")} invalid={!!errors.name} /></Field>
          <Field label="Stars">
            <Select value={form.starClass} onChange={set("starClass")}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Address" error={errors.address}><Input value={form.address} onChange={set("address")} invalid={!!errors.address} /></Field>
        <Field label="Description" hint={`${form.description.length}/5000`}><Textarea rows={5} maxLength={5000} value={form.description} onChange={set("description")} /></Field>
        <Field label="Amenities" hint="Separate with commas, like WiFi, Pool, Breakfast"><Input value={form.amenities} onChange={set("amenities")} /></Field>
        <div><Button type="submit" loading={saving}>Save details</Button></div>
      </form>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[15px] font-medium">Photos</h3>
            <p className="text-sm text-ink-2">JPG or PNG, up to 5 MB each, 5 photos max</p>
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
          {hotel.photos.length < 5 && (
            <Button variant="secondary" size="sm" loading={uploading} icon={<ImagePlus size={14} strokeWidth={1.5} />} onClick={() => fileRef.current?.click()}>Upload</Button>
          )}
        </div>
        {photoError && <div className="mt-4"><Alert>{photoError}</Alert></div>}
        {hotel.photos.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {hotel.photos.map((p) => (
              <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="h-full w-full object-cover" />
                <button onClick={() => removePhoto(p.id)} aria-label="Delete photo" className="absolute top-1.5 right-1.5 flex size-7 cursor-pointer items-center justify-center rounded-md bg-surface/90 text-ink-2 opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger focus:opacity-100">
                  <X size={14} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">No photos yet</p>
        )}
      </section>
    </div>
  );
}
