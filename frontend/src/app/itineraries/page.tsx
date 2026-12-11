"use client";

import { CalendarDays, Compass, Lock, Plus, Globe } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Stagger } from "@/components/motion";
import { Alert, Button, ButtonLink, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Pagination, Select, Spinner } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface ItinerarySummary {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  days: number;
  visibility: "Public" | "Private";
  updatedAt: string;
}

interface Country {
  _id: string;
  name: string;
}

/** ITN-01: create an itinerary (title, countries, start date). */
function CreateItinerary({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data: countries } = useApi<Country[]>(open ? "/countries" : null);
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addCountry = (code: string) => code && !picked.includes(code) && setPicked([...picked, code]);
  const name = (code: string) => countries?.find((c) => c._id === code)?.name ?? code;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Title is required";
    if (!picked.length) next.countries = "Pick at least one country";
    if (!startDate) next.startDate = "Pick a start date";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const created = await api.post<{ id: string }>("/itineraries", { title: title.trim(), countries: picked, startDate });
      router.push(`/itineraries/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors?.length) setErrors(Object.fromEntries(err.errors.map((x) => [x.field, x.messages[0]])));
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New itinerary">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Title" error={errors.title} hint={`${title.length}/100`}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Egypt and UAE in 10 days" invalid={!!errors.title} />
        </Field>
        <Field label="Countries" error={errors.countries}>
          <Select value="" onChange={(e) => addCountry(e.target.value)} invalid={!!errors.countries}>
            <option value="">Add a country</option>
            {(countries ?? []).filter((c) => !picked.includes(c._id)).map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        {picked.length > 0 && (
          <div className="-mt-1 flex flex-wrap gap-1.5">
            {picked.map((code) => (
              <button key={code} type="button" onClick={() => setPicked(picked.filter((x) => x !== code))} className="cursor-pointer rounded-md bg-raised px-2 py-1 text-xs text-ink-2 transition-colors hover:text-ink" aria-label={`Remove ${name(code)}`}>
                {name(code)} ×
              </button>
            ))}
          </div>
        )}
        <Field label="Start date" error={errors.startDate}>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} invalid={!!errors.startDate} />
        </Field>
        <p className="text-sm text-muted">New itineraries are private. You can add days after creating it</p>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Create</Button>
        </div>
      </form>
    </Modal>
  );
}

/** ITN-03: my itineraries, most recently updated first. */
function MyItineraries() {
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data, loading, error, reload } = useApi<Paginated<ItinerarySummary>>("/itineraries", { page });

  return (
    <>
      <PageHeader
        title="My itineraries"
        subtitle="Plan each trip day by day, with activities and a budget"
        action={<div className="flex gap-2"><ButtonLink href="/itineraries/explore" variant="secondary" icon={<Compass size={16} strokeWidth={1.5} />}>Explore</ButtonLink><Button icon={<Plus size={16} strokeWidth={1.5} />} onClick={() => setCreating(true)}>New itinerary</Button></div>}
      />

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState
          icon={<CalendarDays size={24} strokeWidth={1.5} />}
          title="No itineraries yet"
          message="Create one to start planning your trip"
          action={<Button onClick={() => setCreating(true)}>New itinerary</Button>}
        />
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((it) => (
              <Card key={it.id} hover className="relative p-6">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-mono">{it.countries.join(" · ")}</span>
                  <span className="flex items-center gap-1">
                    {it.visibility === "Public" ? <Globe size={14} strokeWidth={1.5} /> : <Lock size={14} strokeWidth={1.5} />}
                    {it.visibility}
                  </span>
                </div>
                <Link href={`/itineraries/${it.id}`} className="mt-3 block text-[17px] font-medium text-ink after:absolute after:inset-0">
                  {it.title}
                </Link>
                <p className="mt-2 text-sm text-ink-2">
                  {formatDate(it.startDate)} · <span className="font-mono tabular-nums">{it.days}</span> {it.days === 1 ? "day" : "days"}
                </p>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}

      <CreateItinerary open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

export default function ItinerariesPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <MyItineraries />
      </Container>
    </RequireAuth>
  );
}
