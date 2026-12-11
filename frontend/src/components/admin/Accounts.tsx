"use client";

import { KeyRound, UserPlus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, Badge, Button, ConfirmModal, EmptyState, ErrorState, Field, Input, Modal, Pagination, Select, Spinner, useToast } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Filters, Table, td } from "./shared";

interface Account {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "active" | "suspended" | "deactivated";
  registeredAt: string;
  airlineId: string | null;
  hotelId: string | null;
  mustChangePassword: boolean;
}

const ROLE_LABEL: Record<string, string> = { user: "Traveler", admin: "Admin", airline_moderator: "Airline moderator", hotel_moderator: "Hotel moderator" };
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

/** ACC-14 to ACC-16: list, search, suspend, reactivate, reset passwords, create moderators. */
export function Accounts() {
  const toast = useToast();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ q: "", role: "", status: "" });
  const [page, setPage] = useState(1);
  const { data, setData, loading, error, reload } = useApi<Paginated<Account>>("/admin/accounts", { page, q: query.q || undefined, role: query.role || undefined, status: query.status || undefined });
  const [confirm, setConfirm] = useState<{ account: Account; action: "suspend" | "reactivate" } | null>(null);
  const [reset, setReset] = useState<Account | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const act = async () => {
    if (!confirm || !data) return;
    setBusy(true);
    try {
      await api.patch(`/admin/accounts/${confirm.account.id}/${confirm.action}`);
      setData({ ...data, items: data.items.map((a) => (a.id === confirm.account.id ? { ...a, status: confirm.action === "suspend" ? "suspended" : "active" } : a)) });
      toast(confirm.action === "suspend" ? `${confirm.account.name} suspended` : `${confirm.account.name} reactivated`);
      setConfirm(null);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Filters>
        <form className="lg:col-span-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery({ ...query, q: search.trim() }); }}>
          <Field label="Search"><Input placeholder="Name or email, then Enter" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
        </form>
        <Field label="Role">
          <Select value={query.role} onChange={(e) => { setPage(1); setQuery({ ...query, role: e.target.value }); }}>
            <option value="">All</option>
            {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={query.status} onChange={(e) => { setPage(1); setQuery({ ...query, status: e.target.value }); }}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </Select>
        </Field>
      </Filters>
      <div className="mb-4 flex justify-end">
        <Button size="sm" icon={<UserPlus size={14} strokeWidth={1.5} />} onClick={() => setCreating(true)}>New moderator</Button>
      </div>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<Users size={24} strokeWidth={1.5} />} title="No accounts match" />
      ) : (
        <>
          <Table head={["Name", "Role", "Status", "Registered", ""]}>
            {data.items.map((a) => (
              <tr key={a.id}>
                <td className={td}><p>{a.name}</p><p className="text-xs text-muted">{a.email}</p></td>
                <td className={td}>{ROLE_LABEL[a.role] ?? a.role}{a.mustChangePassword && <p className="text-xs text-muted">Must change password</p>}</td>
                <td className={td}><Badge tone={a.status === "active" ? "success" : a.status === "suspended" ? "warning" : "neutral"}>{a.status[0].toUpperCase() + a.status.slice(1)}</Badge></td>
                <td className={`${td} text-ink-2`}>{formatDate(a.registeredAt)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>
                  {a.id !== user?.id && a.role !== "admin" && a.status !== "deactivated" && (
                    <span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" icon={<KeyRound size={14} strokeWidth={1.5} />} onClick={() => setReset(a)}>Reset</Button>
                      {a.status === "active"
                        ? <Button size="sm" variant="secondary" onClick={() => setConfirm({ account: a, action: "suspend" })}>Suspend</Button>
                        : <Button size="sm" variant="secondary" onClick={() => setConfirm({ account: a, action: "reactivate" })}>Reactivate</Button>}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={act}
        loading={busy}
        danger={confirm?.action === "suspend"}
        title={confirm?.action === "suspend" ? `Suspend ${confirm?.account.name}?` : `Reactivate ${confirm?.account.name}?`}
        message={confirm?.action === "suspend" ? "They are signed out and cannot log in until reactivated" : "They can log in again"}
        confirmText={confirm?.action === "suspend" ? "Suspend" : "Reactivate"}
      />
      {reset && <ResetPassword account={reset} onClose={() => setReset(null)} />}
      {creating && <CreateModerator onClose={() => setCreating(false)} onCreated={() => { setCreating(false); void reload(); }} />}
    </div>
  );
}

function ResetPassword({ account, onClose }: { account: Account; onClose: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!PASSWORD_RULE.test(password)) return setError("At least 8 characters, with a letter and a digit");
    setBusy(true);
    setError(null);
    try {
      await api.post(`/admin/users/${account.id}/reset-password`, { temporaryPassword: password });
      toast(`Temporary password set for ${account.name}`);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={`Reset password for ${account.name}`}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Temporary password" hint="They must pick a new one at their next login"><Input type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Set password</Button></div>
      </form>
    </Modal>
  );
}

function CreateModerator({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", role: "airline_moderator", providerId: "", temporaryPassword: "" });
  const { data: providers } = useApi<Paginated<{ id: string; name: string; active: boolean }>>(form.role === "airline_moderator" ? "/admin/airlines" : "/admin/hotels", { page: 1 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value, ...(k === "role" ? { providerId: "" } : {}) });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Required";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid email";
    if (!form.providerId) next.providerId = "Choose one";
    if (!PASSWORD_RULE.test(form.temporaryPassword)) next.temporaryPassword = "At least 8 characters, with a letter and a digit";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await api.post("/admin/moderators", { ...form, name: form.name.trim(), email: form.email.trim() });
      toast("Moderator created");
      onCreated();
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="New moderator">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Name" error={errors.name}><Input value={form.name} onChange={set("name")} invalid={!!errors.name} /></Field>
        <Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={set("email")} invalid={!!errors.email} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <Select value={form.role} onChange={set("role")}>
              <option value="airline_moderator">Airline moderator</option>
              <option value="hotel_moderator">Hotel moderator</option>
            </Select>
          </Field>
          <Field label={form.role === "airline_moderator" ? "Airline" : "Hotel"} error={errors.providerId}>
            <Select value={form.providerId} onChange={set("providerId")} invalid={!!errors.providerId}>
              <option value="">Choose</option>
              {providers?.items.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Temporary password" error={errors.temporaryPassword} hint="They must change it at first login"><Input autoComplete="off" value={form.temporaryPassword} onChange={set("temporaryPassword")} invalid={!!errors.temporaryPassword} /></Field>
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Create</Button></div>
      </form>
    </Modal>
  );
}
