"use client";

import { Compass, Search } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { Stagger } from "@/components/motion";
import { Alert, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, Select, Spinner } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { City } from "@/lib/hotels";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface PublicSummary {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  days: number;
  author: { id: string; name: string };
  cities: string[];
}

/** ITN-20, ITN-21: anyone can browse public itineraries by keyword, length, country and city. */
function Explore() {
  const { data: countries } = useApi<{ _id: string; name: string }[]>("/countries");
  const { data: cities } = useApi<City[]>("/cities");
  const [draft, setDraft] = useState({ keyword: "", countryCode: "", cityId: "", minDays: "", maxDays: "" });
  const [query, setQuery] = useState(draft);
  const [page, setPage] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const { data, loading, error, reload } = useApi<Paginated<PublicSummary>>("/itineraries/public/search", {
    page,
    keyword: query.keyword || undefined,
    countryCode: query.countryCode || undefined,
    cityId: query.cityId || undefined,
    minDays: query.minDays || undefined,
    maxDays: query.maxDays || undefined,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const min = draft.minDays === "" ? null : Number(draft.minDays);
    const max = draft.maxDays === "" ? null : Number(draft.maxDays);
    if ((min !== null && !(Number.isInteger(min) && min >= 0 && min <= 60)) || (max !== null && !(Number.isInteger(max) && max >= 0 && max <= 60))) {
      return setFormError("Days must be whole numbers from 0 to 60");
    }
    if (min !== null && max !== null && min > max) return setFormError("Minimum days cannot be more than maximum days");
    setFormError(null);
    setPage(1);
    setQuery({ ...draft, keyword: draft.keyword.trim() });
  };

  const cityName = (id: string) => cities?.find((c) => c._id === id)?.name ?? id;
  const shownCities = (cities ?? []).filter((c) => !draft.countryCode || c.countryCode === draft.countryCode);

  return (
    <>
      <PageHeader title="Explore itineraries" subtitle="Trips other travelers shared. Copy one to make it your own" />
      <form onSubmit={submit} className="mb-8 grid gap-3 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_90px_90px_auto] lg:items-end" noValidate>
        <Field label="Keyword"><Input placeholder="Title, country or city" value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} /></Field>
        <Field label="Country">
          <Select value={draft.countryCode} onChange={(e) => setDraft({ ...draft, countryCode: e.target.value, cityId: "" })}>
            <option value="">Any</option>
            {(countries ?? []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="City">
          <Select value={draft.cityId} onChange={(e) => setDraft({ ...draft, cityId: e.target.value })}>
            <option value="">Any</option>
            {shownCities.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Min days"><Input type="number" min={0} max={60} value={draft.minDays} onChange={(e) => setDraft({ ...draft, minDays: e.target.value })} /></Field>
        <Field label="Max days"><Input type="number" min={0} max={60} value={draft.maxDays} onChange={(e) => setDraft({ ...draft, maxDays: e.target.value })} /></Field>
        <Button type="submit" icon={<Search size={16} strokeWidth={1.5} />}>Search</Button>
      </form>
      {formError && <div className="mb-6"><Alert>{formError}</Alert></div>}

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.items.length ? (
        <EmptyState icon={<Compass size={24} strokeWidth={1.5} />} title="No itineraries found" message="Try a different keyword or fewer filters" />
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((it) => (
              <Card key={it.id} hover className="relative p-6">
                <p className="font-mono text-xs text-muted">{it.countries.join(" · ")}</p>
                <Link href={`/itineraries/public/${it.id}`} className="mt-3 block text-[17px] font-medium wrap-anywhere text-ink after:absolute after:inset-0">{it.title}</Link>
                <p className="mt-2 text-sm text-ink-2">{it.cities.map(cityName).join(", ") || "No days yet"}</p>
                <p className="mt-3 text-xs text-muted">
                  {formatDate(it.startDate)} · <span className="font-mono tabular-nums">{it.days}</span> {it.days === 1 ? "day" : "days"} · by {it.author.name}
                </p>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default function ExplorePage() {
  return (
    <Container className="py-12">
      <Explore />
    </Container>
  );
}
