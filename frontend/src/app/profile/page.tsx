"use client";

import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn } from "@/components/motion";
import { Alert, Button, ConfirmModal, Field, Input, PageHeader, Select, useToast } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { formatDate } from "@/lib/format";
import type { User } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Currency {
  _id: string;
  name: string;
}

/** ACC-09, ACC-11, ACC-12: view and edit my profile, deactivate my account. */
function ProfileForm({ user }: { user: User }) {
  const { refreshUser, logout } = useAuth();
  const { setCurrency } = useCurrency();
  const toast = useToast();
  const router = useRouter();
  const { data: currencies } = useApi<Currency[]>("/currencies");

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [currency, setCurrencyField] = useState(user.preferredCurrency);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) next.phone = "7 to 15 digits, with an optional + at the start";
    else if (!phone && user.phone) next.phone = "A saved phone number can be changed but not removed";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await api.patch<User>("/users/me", { name: name.trim(), ...(phone ? { phone } : {}), preferredCurrency: currency });
      await refreshUser();
      setCurrency(currency);
      toast("Profile saved");
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const onDeactivate = async () => {
    setDeactivating(true);
    setDeactivateError(null);
    try {
      await api.del("/users/me");
      await logout().catch(() => {});
      router.push("/");
    } catch (err) {
      // Blocked while there are upcoming Confirmed bookings (ACC-12): the backend explains why.
      setDeactivateError(errorMessage(err));
      setConfirmOpen(false);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <FadeIn className="grid max-w-2xl gap-6">
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h2 className="text-[17px] font-medium">Personal details</h2>
        <p className="mt-1 text-sm text-ink-2">Member since {formatDate(user.createdAt)}</p>

        <form onSubmit={onSave} className="mt-6 grid gap-4" noValidate>
          <Field label="Full name" error={errors.name}>
            <Input value={name} onChange={(e) => setName(e.target.value)} invalid={!!errors.name} autoComplete="name" />
          </Field>
          <Field label="Email" hint="Email cannot be changed">
            <Input value={user.email} disabled />
          </Field>
          <Field label="Phone" error={errors.phone} hint="International format, for example +201001234567">
            <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} invalid={!!errors.phone} autoComplete="tel" />
          </Field>
          <Field label="Preferred currency" error={errors.preferredCurrency} hint="Trip budgets are shown in this currency">
            <Select value={currency} onChange={(e) => setCurrencyField(e.target.value)}>
              {(currencies ?? [{ _id: currency, name: currency }]).map((c) => (
                <option key={c._id} value={c._id}>
                  {c._id} · {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="pt-2">
            <Button type="submit" loading={saving}>Save changes</Button>
          </div>
        </form>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-6 sm:px-8">
        <div>
          <h2 className="text-[17px] font-medium">Password</h2>
          <p className="mt-1 text-sm text-ink-2">Change the password you use to log in</p>
        </div>
        <Link href="/change-password" className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line px-5 text-[15px] font-medium text-ink transition-colors hover:bg-raised">
          <KeyRound size={16} strokeWidth={1.5} className="text-muted" />
          Change password
        </Link>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:px-8">
        <h2 className="text-[17px] font-medium">Deactivate account</h2>
        <p className="mt-1 text-sm text-ink-2">You will be logged out and will not be able to log in again. Not possible while you have upcoming confirmed bookings</p>
        {deactivateError && <div className="mt-4"><Alert>{deactivateError}</Alert></div>}
        <Button variant="secondary" className="mt-5 text-danger" onClick={() => setConfirmOpen(true)}>Deactivate account</Button>
      </section>

      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={onDeactivate}
        loading={deactivating}
        danger
        title="Deactivate your account?"
        message="You will be logged out right away. This cannot be undone from the app"
        confirmText="Deactivate"
      />
    </FadeIn>
  );
}

function ProfileContent() {
  const { user } = useAuth();
  if (!user) return null;
  return <ProfileForm key={user.id} user={user} />;
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <Container className="py-12">
        <PageHeader title="Profile" subtitle="Your details and account settings" />
        <ProfileContent />
      </Container>
    </RequireAuth>
  );
}
