"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard } from "@/components/layout/AuthCard";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (!PASSWORD_RULE.test(form.password)) next.password = "At least 8 characters, with a letter and a digit";
    if (form.confirm !== form.password) next.confirm = "Passwords do not match";
    if (!accept) next.accept = "You must accept the terms and privacy policy";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      router.push("/login?registered=1");
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) {
        setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      }
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Create an account"
      subtitle="Book flights and hotels and plan every day of your trip"
      footer={<>Already have an account? <Link href="/login" className="text-brand-700 underline underline-offset-4 hover:text-brand-600">Log in</Link></>}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Full name" error={errors.name}>
          <Input autoComplete="name" value={form.name} onChange={set("name")} invalid={!!errors.name} />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} invalid={!!errors.email} />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a digit">
          <Input type="password" autoComplete="new-password" value={form.password} onChange={set("password")} invalid={!!errors.password} />
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          <Input type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} invalid={!!errors.confirm} />
        </Field>
        <div>
          <Checkbox checked={accept} onChange={(e) => setAccept(e.target.checked)}>I accept the terms and privacy policy</Checkbox>
          {errors.accept && <p className="mt-1 text-sm text-danger">{errors.accept}</p>}
        </div>
        <Button type="submit" loading={loading} className="mt-2 w-full">Create account</Button>
      </form>
    </AuthCard>
  );
}
