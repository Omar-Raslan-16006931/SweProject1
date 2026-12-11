"use client";

import { ArrowLeft, Clock, Globe, Lock, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn, Stagger } from "@/components/motion";
import { Button, Card, ConfirmModal, EmptyState, ErrorState, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import { formatDate, formatMoney } from "@/lib/format";
import { useApi } from "@/lib/use-api";

interface Activity {
  id: string;
  name: string;
  description?: string;
  time: string | null;
  cost: number | null;
  currency: string | null;
}

interface Day {
  id: string;
  dayNumber: number;
  date: string;
  cityName: string;
  notes?: string;
  activities: Activity[];
  budgets: { id: string; category: string; amount: number; currency: string; description?: string }[];
}

interface Itinerary {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  endDate: string | null;
  dayCount: number;
  visibility: "Public" | "Private";
  days: Day[];
}

interface BudgetSummary {
  currency: string;
  rateDate: string;
  byCategory: Record<string, number>;
  byDay: { dayId: string; total: number }[];
  total: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  food: "Food",
  accommodation: "Accommodation",
  in_city_transport: "In-city transport",
  activities: "Activities",
  intercity_transport: "Intercity transport",
};

const label = (key: string) => CATEGORY_LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** ITN-03, ITN-09, ITN-14, ITN-18, ITN-20: one itinerary with its days, activities and budget in my currency. */
function ItineraryDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { currency } = useCurrency();
  const { data: it, setData, loading, error, reload } = useApi<Itinerary>(`/itineraries/${id}`);
  const { data: budget } = useApi<BudgetSummary>(`/itineraries/${id}/budget-summary`, { currency });
  const [toggling, setToggling] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const toggleVisibility = async () => {
    if (!it) return;
    setToggling(true);
    try {
      const visibility = it.visibility === "Public" ? "Private" : "Public";
      const updated = await api.patch<Itinerary>(`/itineraries/${id}`, { visibility });
      setData(updated);
      toast(visibility === "Public" ? "Itinerary is now public" : "Itinerary is now private");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setToggling(false);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/itineraries/${id}`);
      toast("Itinerary deleted");
      router.push("/itineraries");
    } catch (err) {
      toast(errorMessage(err), "error");
      setDeleting(false);
    }
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !it) return <ErrorState message={error ?? "Itinerary not found"} onRetry={reload} />;

  const dayTotal = (dayId: string) => budget?.byDay.find((d) => d.dayId === dayId)?.total;

  return (
    <FadeIn>
      <Link href="/itineraries" className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        My itineraries
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="font-mono text-xs text-muted">{it.countries.join(" · ")}</p>
          <h1 className="mt-2 text-[32px] leading-tight font-medium tracking-[-0.02em]">{it.title}</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {formatDate(it.startDate)}
            {it.endDate && it.endDate !== it.startDate && <> to {formatDate(it.endDate)}</>} · {it.dayCount} {it.dayCount === 1 ? "day" : "days"}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" loading={toggling} onClick={toggleVisibility} icon={it.visibility === "Public" ? <Globe size={16} strokeWidth={1.5} /> : <Lock size={16} strokeWidth={1.5} />}>
            {it.visibility === "Public" ? "Public" : "Private"}
          </Button>
          <Button variant="ghost" aria-label="Delete itinerary" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} strokeWidth={1.5} />
          </Button>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          {!it.days.length ? (
            <EmptyState title="No days yet" message="Days you add to this itinerary will show up here" />
          ) : (
            <Stagger className="grid gap-4">
              {it.days.map((d) => (
                <Card key={d.id} className="p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[17px] font-medium">
                      Day {d.dayNumber} · {d.cityName}
                    </h2>
                    <span className="text-xs text-muted">{formatDate(d.date)}</span>
                  </div>
                  {d.notes && <p className="mt-2 text-sm leading-relaxed text-ink-2">{d.notes}</p>}

                  {d.activities.length > 0 && (
                    <ul className="mt-4 divide-y divide-line border-t border-line">
                      {d.activities.map((a) => (
                        <li key={a.id} className="flex items-start gap-4 py-3 text-sm">
                          <span className="flex w-14 items-center gap-1 pt-px font-mono text-xs text-muted tabular-nums">
                            {a.time ? a.time : <Clock size={14} strokeWidth={1.5} aria-label="No time set" />}
                          </span>
                          <span className="flex-1">
                            <span className="text-ink">{a.name}</span>
                            {a.description && <span className="mt-0.5 block text-ink-2">{a.description}</span>}
                          </span>
                          {a.cost != null && <span className="font-mono text-xs text-ink-2 tabular-nums">{formatMoney(a.cost, a.currency ?? undefined)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}

                  {dayTotal(d.id) !== undefined && (
                    <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
                      <span className="text-ink-2">Day budget</span>
                      <span className="font-mono tabular-nums">{formatMoney(dayTotal(d.id), budget?.currency)}</span>
                    </div>
                  )}
                </Card>
              ))}
            </Stagger>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="text-sm text-ink-2">Total budget</p>
            <p className="mt-1 font-mono text-[28px] leading-tight font-medium tabular-nums">{budget ? formatMoney(budget.total, budget.currency) : "–"}</p>
            {budget && (
              <>
                <ul className="mt-5 grid gap-2 border-t border-line pt-4 text-sm">
                  {Object.entries(budget.byCategory).map(([key, value]) => (
                    <li key={key} className="flex justify-between">
                      <span className="text-ink-2">{label(key)}</span>
                      <span className="font-mono tabular-nums">{formatMoney(value, budget.currency)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-muted">Converted to {budget.currency} with rates from {formatDate(budget.rateDate)}</p>
              </>
            )}
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={onDelete}
        loading={deleting}
        danger
        title="Delete this itinerary?"
        message="Its days, activities and budget entries are deleted too. Copies other travelers made are not affected"
        confirmText="Delete"
      />
    </FadeIn>
  );
}

export default function ItineraryPage() {
  return (
    <RequireAuth>
      <Container className="py-12">
        <ItineraryDetail />
      </Container>
    </RequireAuth>
  );
}
