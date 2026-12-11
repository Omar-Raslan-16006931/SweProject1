"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthCard } from "@/components/layout/AuthCard";
import { Alert, Button, Field, Input } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const { login, expired } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const me = await login(email, password);
      const next = params.get("next");
      if (me.mustChangePassword) router.push("/change-password");
      else router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : me.homePath || "/");
    } catch (err) {
      // 423 = locked after 5 failed attempts; the backend message says for how long.
      setError(err instanceof ApiError && err.status === 401 ? "Invalid email or password" : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Log in"
      subtitle="Manage your bookings and trip plans"
      footer={<>New here? <Link href="/register" className="text-brand-700 underline underline-offset-4 hover:text-brand-600">Create an account</Link></>}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {expired && !error && <Alert tone="info">Your session expired after 30 minutes of inactivity. Please log in again</Alert>}
        {params.get("registered") && !error && <Alert tone="success">Account created. You can log in now</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field label="Email">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" loading={loading} className="mt-2 w-full">Log in</Button>
      </form>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
