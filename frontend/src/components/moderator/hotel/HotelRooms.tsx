"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BedDouble, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, Badge, Button, Checkbox, ConfirmModal, EmptyState, Field, Input, Modal, Pagination, Spinner, useToast } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { softSpring } from "@/lib/motion";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Range {
  id: string;
  from: string;
  to: string;
  reason?: string | null;
}

interface Room {
  id: string;
  number: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
  active: boolean;
  availability: Range[];
  blocks: Range[];
}

/** HTL-04 to HTL-08: rooms, bookable date ranges and blocked nights. */
export function HotelRooms({ hotelId }: { hotelId: string }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, setData, loading, error, reload } = useApi<Paginated<Room>>(`/hotels/${hotelId}/rooms`, { page });
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);

  const replace = (room: Room) => data && setData({ ...data, items: data.items.map((r) => (r.id === room.id ? room : r)) });

  const patch = async (room: Room, body: Record<string, unknown>, ok?: string) => {
    try {
      const updated = await api.patch<Room>(`/hotels/${hotelId}/rooms/${room.id}`, body);
      replace(updated);
      if (ok) toast(ok);
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const availability = async (room: Room, body: Record<string, unknown>, method: "post" | "patch", ok: string) => {
    try {
      const updated = method === "post" ? await api.post<Room>(`/hotels/${hotelId}/rooms/${room.id}/availability`, body) : await api.patch<Room>(`/hotels/${hotelId}/rooms/${room.id}/availability`, body);
      if (updated && "id" in updated) replace(updated);
      else await reload();
      toast(ok);
      return true;
    } catch (err) {
      toast(errorMessage(err), "error");
      return false;
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/hotels/${hotelId}/rooms/${deleting.id}`);
      toast(`Room ${deleting.number} deleted`);
      setDeleting(null);
      await reload();
    } catch (err) {
      toast(errorMessage(err), "error");
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-ink-2">Rooms are bookable only on nights inside one of their date ranges, and never on blocked nights</p>
        <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setCreating(true)}>New room</Button>
      </div>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !data?.items.length ? (
        <EmptyState icon={<BedDouble size={24} strokeWidth={1.5} />} title="No rooms yet" message="Add a room, then give it the dates it can be booked" />
      ) : (
        <>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {data.items.map((r) => (
              <li key={r.id}>
                <button onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id} className="flex w-full cursor-pointer flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 text-left transition-colors hover:bg-raised/50">
                  <span className="min-w-40 flex-1 text-[15px] font-medium">
                    {r.type} <span className="font-mono text-xs text-muted">#{r.number}</span>
                  </span>
                  <span className="text-sm text-ink-2">Up to {r.maxOccupancy} · {r.beds} beds</span>
                  <span className="font-mono text-sm tabular-nums">{formatMoney(r.pricePerNight)}</span>
                  <span className="text-xs text-muted">{r.availability.length} ranges · {r.blocks.length} blocks</span>
                  {!r.active && <Badge tone="danger">Inactive</Badge>}
                  <motion.span animate={{ rotate: open === r.id ? 180 : 0 }} className="text-muted"><ChevronDown size={16} strokeWidth={1.5} /></motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {open === r.id && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={softSpring} className="overflow-hidden">
                      <RoomEditor room={r} onPatch={(body, ok) => patch(r, body, ok)} onAvailability={(body, method, ok) => availability(r, body, method, ok)} onDelete={() => setDeleting(r)} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      <CreateRoom hotelId={hotelId} open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); void reload(); }} />
      <ConfirmModal open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} danger title={`Delete room ${deleting?.number}?`} message="Not possible while the room has upcoming reservations. You can make it inactive instead" confirmText="Delete room" />
    </div>
  );
}

function RoomEditor({ room, onPatch, onAvailability, onDelete }: { room: Room; onPatch: (body: Record<string, unknown>, ok?: string) => Promise<void>; onAvailability: (body: Record<string, unknown>, method: "post" | "patch", ok: string) => Promise<boolean>; onDelete: () => void }) {
  const [price, setPrice] = useState(String(room.pricePerNight));
  const [range, setRange] = useState({ from: "", to: "" });
  const [block, setBlock] = useState({ from: "", to: "", reason: "" });

  const chip = "flex items-center gap-1.5 rounded-md bg-raised px-2 py-1 font-mono text-xs text-ink-2";
  return (
    <div className="grid gap-5 border-t border-line bg-canvas/50 px-5 py-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Price per night (EGP)">
          <Input type="number" min={0.01} step="0.01" className="w-40" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Button variant="secondary" disabled={Number(price) === room.pricePerNight || !(Number(price) > 0)} onClick={() => onPatch({ pricePerNight: Number(price) }, "Price updated")}>Save price</Button>
        <div className="ml-auto flex items-center gap-4">
          <Checkbox checked={room.active} onChange={(e) => onPatch({ active: e.target.checked }, e.target.checked ? "Room is bookable again" : "Room hidden from search")}>Active</Checkbox>
          <button onClick={onDelete} className="flex cursor-pointer items-center gap-1.5 text-sm text-danger hover:underline">
            <Trash2 size={14} strokeWidth={1.5} />
            Delete
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-ink-2">Bookable dates</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {room.availability.length ? room.availability.map((a) => (
              <span key={a.id} className={chip}>
                {formatDate(a.from)} – {formatDate(a.to)}
                <button onClick={() => onAvailability({ action: "remove", rangeId: a.id }, "patch", "Date range removed")} aria-label="Remove range" className="cursor-pointer text-muted hover:text-danger"><X size={12} strokeWidth={1.5} /></button>
              </span>
            )) : <span className="text-xs text-muted">None yet, so the room cannot be booked</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Input type="date" aria-label="First bookable night" className="w-40" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            <Input type="date" aria-label="Last bookable night" className="w-40" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            <Button size="sm" variant="secondary" disabled={!range.from || !range.to} onClick={async () => { if (await onAvailability(range, "post", "Dates added")) setRange({ from: "", to: "" }); }}>Add</Button>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-ink-2">Blocked nights</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {room.blocks.length ? room.blocks.map((b) => (
              <span key={b.id} className={chip} title={b.reason ?? undefined}>
                {formatDate(b.from)} – {formatDate(b.to)}{b.reason ? ` · ${b.reason}` : ""}
                <button onClick={() => onAvailability({ action: "unblock", rangeId: b.id }, "patch", "Nights unblocked")} aria-label="Unblock" className="cursor-pointer text-muted hover:text-danger"><X size={12} strokeWidth={1.5} /></button>
              </span>
            )) : <span className="text-xs text-muted">None</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Input type="date" aria-label="First blocked night" className="w-40" value={block.from} onChange={(e) => setBlock({ ...block, from: e.target.value })} />
            <Input type="date" aria-label="Last blocked night" className="w-40" value={block.to} onChange={(e) => setBlock({ ...block, to: e.target.value })} />
            <Input aria-label="Reason" placeholder="Reason, like maintenance" className="w-48" value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })} />
            <Button size="sm" variant="secondary" disabled={!block.from || !block.to} onClick={async () => { if (await onAvailability({ action: "block", from: block.from, to: block.to, ...(block.reason ? { reason: block.reason } : {}) }, "patch", "Nights blocked")) setBlock({ from: "", to: "", reason: "" }); }}>Block</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CreateRoom({ hotelId, open, onClose, onCreated }: { hotelId: string; open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ number: "", type: "Double", beds: "1", maxOccupancy: "2", pricePerNight: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.number.trim()) next.number = "Required";
    if (!form.type.trim()) next.type = "Required";
    if (!(Number(form.beds) >= 1)) next.beds = "At least 1";
    if (!(Number(form.maxOccupancy) >= 1)) next.maxOccupancy = "At least 1";
    if (!(Number(form.pricePerNight) > 0)) next.pricePerNight = "More than 0";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await api.post(`/hotels/${hotelId}/rooms`, { number: form.number.trim(), type: form.type.trim(), beds: Number(form.beds), maxOccupancy: Number(form.maxOccupancy), pricePerNight: Number(form.pricePerNight) });
      setForm({ number: "", type: "Double", beds: "1", maxOccupancy: "2", pricePerNight: "" });
      onCreated();
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New room">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Room number" error={errors.number}><Input value={form.number} onChange={set("number")} placeholder="204" className="font-mono" invalid={!!errors.number} /></Field>
          <Field label="Type" error={errors.type}><Input value={form.type} onChange={set("type")} placeholder="Double" invalid={!!errors.type} /></Field>
          <Field label="Beds" error={errors.beds}><Input type="number" min={1} value={form.beds} onChange={set("beds")} invalid={!!errors.beds} /></Field>
          <Field label="Max guests" error={errors.maxOccupancy}><Input type="number" min={1} value={form.maxOccupancy} onChange={set("maxOccupancy")} invalid={!!errors.maxOccupancy} /></Field>
        </div>
        <Field label="Price per night (EGP)" error={errors.pricePerNight}><Input type="number" min={0.01} step="0.01" value={form.pricePerNight} onChange={set("pricePerNight")} invalid={!!errors.pricePerNight} /></Field>
        <p className="text-xs text-muted">After creating it, open the room and add the dates it can be booked</p>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Create room</Button>
        </div>
      </form>
    </Modal>
  );
}
