"use client";

import { Building2, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Spinner, Tabs, Textarea, useToast } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { City } from "@/lib/hotels";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Table, td } from "./shared";

interface Provider {
  id: string;
  name: string;
  active: boolean;
  code?: string;
  cityId?: string;
  countryCode?: string;
  starClass?: number;
}

type Kind = "airline" | "hotel";

/** FLT-01, HTL-01, ACC-15: airlines and hotels, create them, deactivate or reactivate. */
export function Providers() {
  const toast = useToast();
  const [kind, setKind] = useState<Kind>("airline");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { data, setData, loading, error, reload } = useApi<Paginated<Provider>>(kind === "airline" ? "/admin/airlines" : "/admin/hotels", { page, q: q || undefined });
  const { data: cities } = useApi<City[]>("/cities");
  const [confirm, setConfirm] = useState<Provider | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (!confirm || !data) return;
    setBusy(true);
    try {
      const res = await api.patch<{ active: boolean }>(`/admin/providers/${kind}/${confirm.id}/${confirm.active ? "deactivate" : "reactivate"}`);
      setData({ ...data, items: data.items.map((p) => (p.id === confirm.id ? { ...p, active: res.active } : p)) });
      toast(res.active ? `${confirm.name} reactivated` : `${confirm.name} deactivated`);
      setConfirm(null);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs value={kind} onChange={(v) => { setKind(v); setPage(1); setQ(""); setSearch(""); }} options={[{ value: "airline", label: "Airlines" }, { value: "hotel", label: "Hotels" }]} />
        <div className="flex items-end gap-2">
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search.trim()); }}>
            <Input aria-label="Search by name" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
          </form>
          <Button icon={<Plus size={16} strokeWidth={1.5} />} onClick={() => setCreating(true)}>New {kind}</Button>
        </div>
      </div>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<Building2 size={24} strokeWidth={1.5} />} title={`No ${kind}s found`} />
      ) : (
        <>
          <Table head={kind === "airline" ? ["Name", "Code", "Status", ""] : ["Name", "City", "Stars", "Status", ""]}>
            {data.items.map((p) => (
              <tr key={p.id}>
                <td className={td}>{p.name}</td>
                {kind === "airline" ? <td className={`${td} font-mono`}>{p.code}</td> : (
                  <>
                    <td className={`${td} text-ink-2`}>{cities?.find((c) => c._id === p.cityId)?.name ?? p.cityId}</td>
                    <td className={`${td} font-mono`}>{p.starClass ?? "–"}</td>
                  </>
                )}
                <td className={td}><Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Active" : "Deactivated"}</Badge></td>
                <td className={`${td} text-right`}><Button size="sm" variant="secondary" onClick={() => setConfirm(p)}>{p.active ? "Deactivate" : "Reactivate"}</Button></td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={toggle}
        loading={busy}
        danger={confirm?.active}
        title={confirm?.active ? `Deactivate ${confirm?.name}?` : `Reactivate ${confirm?.name}?`}
        message={confirm?.active ? `It disappears from search and its moderators lose access. Existing bookings stay as they are` : "It shows in search again"}
        confirmText={confirm?.active ? "Deactivate" : "Reactivate"}
      />
      {creating && <CreateProvider kind={kind} cities={cities ?? []} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); toast(`${kind === "airline" ? "Airline" : "Hotel"} created`); void reload(); }} />}
    </div>
  );
}

function CreateProvider({ kind, cities, onClose, onCreated }: { kind: Kind; cities: City[]; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", code: "", address: "", cityId: "", starClass: "3", description: "", amenities: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Required";
    if (kind === "airline" && !/^[A-Za-z0-9]{2,3}$/.test(form.code.trim())) next.code = "2 or 3 letters or digits, like MS";
    if (kind === "hotel") {
      if (!form.address.trim()) next.address = "Required";
      if (!form.cityId) next.cityId = "Choose a city";
    }
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      if (kind === "airline") {
        await api.post("/airlines", { name: form.name.trim(), code: form.code.trim().toUpperCase() });
      } else {
        const city = cities.find((c) => c._id === form.cityId)!;
        await api.post("/hotels", {
          name: form.name.trim(), address: form.address.trim(), cityId: city._id, countryCode: city.countryCode, starClass: Number(form.starClass),
          description: form.description.trim() || undefined, amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        });
      }
      onCreated();
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={kind === "airline" ? "New airline" : "New hotel"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Name" error={errors.name}><Input autoFocus value={form.name} onChange={set("name")} invalid={!!errors.name} /></Field>
        {kind === "airline" ? (
          <Field label="Code" error={errors.code}><Input className="font-mono uppercase" maxLength={3} value={form.code} onChange={set("code")} invalid={!!errors.code} /></Field>
        ) : (
          <>
            <Field label="Address" error={errors.address}><Input value={form.address} onChange={set("address")} invalid={!!errors.address} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City" error={errors.cityId}>
                <Select value={form.cityId} onChange={set("cityId")} invalid={!!errors.cityId}>
                  <option value="">Choose</option>
                  {cities.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Stars">
                <Select value={form.starClass} onChange={set("starClass")}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</Select>
              </Field>
            </div>
            <Field label="Description" hint="Optional"><Textarea rows={3} maxLength={5000} value={form.description} onChange={set("description")} /></Field>
            <Field label="Amenities" hint="Optional, separated by commas"><Input value={form.amenities} onChange={set("amenities")} /></Field>
          </>
        )}
        <p className="text-xs text-muted">Then create a moderator for it in Accounts</p>
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Create</Button></div>
      </form>
    </Modal>
  );
}
