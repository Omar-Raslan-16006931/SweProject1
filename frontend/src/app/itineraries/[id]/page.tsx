"use client";

import { ArrowDown, ArrowLeft, ArrowUp, BedDouble, Clock, FileDown, Globe, ImagePlus, Lock, Pencil, Plane, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ActivityForm, BudgetForm, DayForm, TransportForm } from "@/components/itineraries/ItemForms";
import { EditTrip } from "@/components/itineraries/EditTrip";
import { LinkBookingForm } from "@/components/itineraries/LinkBooking";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn } from "@/components/motion";
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCurrency } from "@/lib/currency";
import type { Airport } from "@/lib/flights";
import { formatDate, formatMoney } from "@/lib/format";
import type { City } from "@/lib/hotels";
import { addDaysIso, categoryLabel, type Activity, type Budget, type BudgetSummary, type Day, type Itinerary, type TransportCost } from "@/lib/itineraries";
import { useApi } from "@/lib/use-api";

type Editing =
  | { kind: "day"; day: Day | null }
  | { kind: "activity"; day: Day; activity: Activity | null }
  | { kind: "budget"; day: Day; budget: Budget | null }
  | { kind: "transport"; cost: TransportCost | null }
  | { kind: "trip" }
  | { kind: "link"; day: Day }
  | null;

type Deleting = { label: string; message: string; path: string } | null;

const iconBtn = "print-hide flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

/** ITN-01 to ITN-20: view and edit one of my itineraries. */
function ItineraryDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { currency } = useCurrency();
  const { data: it, setData, loading, error, reload } = useApi<Itinerary>(`/itineraries/${id}`);
  const { data: budget, reload: reloadBudget } = useApi<BudgetSummary>(`/itineraries/${id}/budget-summary`, { currency });
  const { data: cities } = useApi<City[]>("/cities");
  const { data: currencyList } = useApi<{ _id: string }[]>("/currencies");
  const { data: airports } = useApi<Airport[]>("/airports");
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Deleting>(null);
  const [deleteTrip, setDeleteTrip] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<string | null>(null);

  const currencies = currencyList?.map((c) => c._id) ?? [currency];

  /** Every itinerary write returns the full itinerary, so we swap it in and refresh the budget. */
  const apply = (updated: Itinerary) => {
    setData(updated);
    void reloadBudget();
  };

  const run = async (fn: () => Promise<Itinerary>, ok: string) => {
    try {
      apply(await fn());
      toast(ok);
      setEditing(null);
    } catch (err) {
      toast(errorMessage(err), "error");
      throw err;
    }
  };

  const submitWith = (fn: (body: Record<string, unknown>) => Promise<Itinerary>, ok: string) => async (body: Record<string, unknown>) => {
    apply(await fn(body));
    toast(ok);
    setEditing(null);
  };

  const toggleVisibility = async () => {
    if (!it) return;
    setBusy(true);
    const visibility = it.visibility === "Public" ? "Private" : "Public";
    await run(() => api.patch<Itinerary>(`/itineraries/${id}`, { visibility }), visibility === "Public" ? "Itinerary is now public" : "Itinerary is now private").catch(() => {});
    setBusy(false);
  };

  const move = (day: Day, position: number) => run(() => api.patch<Itinerary>(`/itineraries/${id}/days/reorder`, { dayId: day.id, position }), `Day moved to position ${position}`).catch(() => {});

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      apply(await api.del<Itinerary>(deleting.path));
      toast(`${deleting.label} deleted`);
      setDeleting(null);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const onDeleteTrip = async () => {
    setBusy(true);
    try {
      await api.del(`/itineraries/${id}`);
      toast("Itinerary deleted");
      router.push("/itineraries");
    } catch (err) {
      toast(errorMessage(err), "error");
      setBusy(false);
    }
  };

  const upload = async (files: FileList | null) => {
    const activityId = uploadFor;
    if (!files?.length || !activityId) return;
    const bad = Array.from(files).find((f) => !["image/jpeg", "image/png"].includes(f.type) || f.size > 5 * 1024 * 1024);
    if (bad) {
      toast(`${bad.name}: only JPG or PNG up to 5 MB`, "error");
    } else {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("images", f));
      await run(() => api.post<Itinerary>(`/activities/${activityId}/images`, fd), "Photos added").catch(() => {});
    }
    if (fileRef.current) fileRef.current.value = "";
    setUploadFor(null);
  };

  if (loading) return <Spinner className="py-32" />;
  if (error || !it) return <ErrorState message={error ?? "Itinerary not found"} onRetry={reload} />;

  const dayTotal = (dayId: string) => budget?.byDay.find((d) => d.dayId === dayId)?.total;
  const cityName = (cid: string) => cities?.find((c) => c._id === cid)?.name ?? cid;
  const airportOf = (cid: string) => airports?.find((a) => a.cityId === cid)?._id;

  return (
    <FadeIn>
      <Link href="/itineraries" className="print-hide inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        My itineraries
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted">{it.countries.join(" · ")}</p>
          <h1 className="mt-2 text-[32px] leading-tight font-medium tracking-[-0.02em] wrap-anywhere">{it.title}</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {formatDate(it.startDate)}
            {it.endDate && it.endDate !== it.startDate && <> to {formatDate(it.endDate)}</>} · {it.dayCount} {it.dayCount === 1 ? "day" : "days"}
          </p>
          {it.clonedFrom && <p className="mt-1 text-sm text-muted">Copied from “{it.clonedFrom.title}” by {it.clonedFrom.authorName}</p>}
          {it.hidden && <Badge tone="danger" className="mt-2">Hidden by a moderator</Badge>}
        </div>
        <div className="print-hide flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => window.print()} icon={<FileDown size={16} strokeWidth={1.5} />}>PDF</Button>
          <Button variant="secondary" onClick={() => setEditing({ kind: "trip" })} icon={<Pencil size={16} strokeWidth={1.5} />}>Edit</Button>
          <Button variant="secondary" loading={busy && !deleting && !deleteTrip} onClick={toggleVisibility} icon={it.visibility === "Public" ? <Globe size={16} strokeWidth={1.5} /> : <Lock size={16} strokeWidth={1.5} />}>
            {it.visibility === "Public" ? "Public" : "Private"}
          </Button>
          <Button variant="ghost" aria-label="Delete itinerary" onClick={() => setDeleteTrip(true)}>
            <Trash2 size={16} strokeWidth={1.5} />
          </Button>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/jpeg,image/png" multiple className="hidden" onChange={(e) => upload(e.target.files)} />

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-4">
          {!it.days.length ? (
            <EmptyState title="No days yet" message="Add the first day and pick the city you will be in" action={<Button icon={<Plus size={16} strokeWidth={1.5} />} onClick={() => setEditing({ kind: "day", day: null })}>Add day</Button>} />
          ) : (
            it.days.map((d, i) => (
              <Card key={d.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[17px] font-medium">Day {d.dayNumber} · {d.cityName}</h2>
                    <p className="text-xs text-muted">{formatDate(d.date)}</p>
                  </div>
                  <div className="flex">
                    <button className={iconBtn} aria-label={`Move day ${d.dayNumber} up`} disabled={i === 0} onClick={() => move(d, i)}><ArrowUp size={16} strokeWidth={1.5} /></button>
                    <button className={iconBtn} aria-label={`Move day ${d.dayNumber} down`} disabled={i === it.days.length - 1} onClick={() => move(d, i + 2)}><ArrowDown size={16} strokeWidth={1.5} /></button>
                    <button className={iconBtn} aria-label={`Edit day ${d.dayNumber}`} onClick={() => setEditing({ kind: "day", day: d })}><Pencil size={16} strokeWidth={1.5} /></button>
                    <button className={iconBtn} aria-label={`Delete day ${d.dayNumber}`} onClick={() => setDeleting({ label: `Day ${d.dayNumber}`, message: "Its activities, photos, budgets and transport costs are deleted too. Later days move up one date", path: `/itineraries/${id}/days/${d.id}` })}><Trash2 size={16} strokeWidth={1.5} /></button>
                  </div>
                </div>
                {d.notes && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-2">{d.notes}</p>}

                <div className="mt-4 border-t border-line">
                  {d.activities.map((a) => (
                    <div key={a.id} className="group flex items-start gap-4 border-b border-line py-3 text-sm">
                      <span className="flex w-12 items-center pt-px font-mono text-xs text-muted tabular-nums">
                        {a.time ? a.time : <Clock size={14} strokeWidth={1.5} aria-label="No time set" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-ink wrap-anywhere">{a.name}</p>
                        {a.description && <p className="mt-0.5 wrap-anywhere whitespace-pre-line text-ink-2">{a.description}</p>}
                        {a.images.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {a.images.map((im) => (
                              <div key={im.id} className="relative size-16 overflow-hidden rounded-lg border border-line bg-raised">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={im.url} alt="" className="h-full w-full object-cover" />
                                <button aria-label="Delete photo" onClick={() => setDeleting({ label: "Photo", message: "The photo is removed from this activity", path: `/activities/${a.id}/images/${im.id}` })} className="absolute top-0.5 right-0.5 flex size-5 cursor-pointer items-center justify-center rounded bg-surface/90 text-ink-2 hover:text-danger">
                                  <X size={12} strokeWidth={1.5} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {a.cost != null && <span className="font-mono text-xs text-ink-2 tabular-nums">{formatMoney(a.cost, a.currency ?? undefined)}</span>}
                      <div className="flex">
                        {a.images.length < 5 && <button className={iconBtn} aria-label={`Add photos to ${a.name}`} onClick={() => { setUploadFor(a.id); fileRef.current?.click(); }}><ImagePlus size={16} strokeWidth={1.5} /></button>}
                        <button className={iconBtn} aria-label={`Edit ${a.name}`} onClick={() => setEditing({ kind: "activity", day: d, activity: a })}><Pencil size={16} strokeWidth={1.5} /></button>
                        <button className={iconBtn} aria-label={`Delete ${a.name}`} onClick={() => setDeleting({ label: "Activity", message: `“${a.name}” and its photos are removed`, path: `/activities/${a.id}` })}><Trash2 size={16} strokeWidth={1.5} /></button>
                      </div>
                    </div>
                  ))}

                  {d.budgets.length > 0 && (
                    <ul className="grid gap-1 border-b border-line py-3 text-sm">
                      {d.budgets.map((b) => (
                        <li key={b.id} className="flex items-center gap-3">
                          <span className="flex-1 text-ink-2">{categoryLabel(b.category)}{b.description ? ` · ${b.description}` : ""}</span>
                          <span className="font-mono text-xs tabular-nums">{formatMoney(b.amount, b.currency)}</span>
                          <button className={iconBtn} aria-label={`Edit ${categoryLabel(b.category)} budget`} onClick={() => setEditing({ kind: "budget", day: d, budget: b })}><Pencil size={14} strokeWidth={1.5} /></button>
                          <button className={iconBtn} aria-label={`Delete ${categoryLabel(b.category)} budget`} onClick={() => setDeleting({ label: "Budget", message: `${categoryLabel(b.category)} ${formatMoney(b.amount, b.currency)} is removed`, path: `/budgets/${b.id}` })}><Trash2 size={14} strokeWidth={1.5} /></button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {(d.bookings ?? []).length > 0 && (
                    <ul className="grid gap-1 border-b border-line py-3 text-sm">
                      {d.bookings!.map((b) => (
                        <li key={b.id} className="flex items-center gap-3">
                          {b.type === "hotel" ? <BedDouble size={14} strokeWidth={1.5} className="text-muted" /> : <Plane size={14} strokeWidth={1.5} className="text-muted" />}
                          <span className="min-w-0 flex-1 text-ink-2 wrap-anywhere">{b.label}{b.reference ? ` · ${b.reference}` : ""}{!b.counts && <span className="ml-1 text-danger">({b.status}, not counted)</span>}</span>
                          <span className="font-mono text-xs tabular-nums">{formatMoney(b.amount, b.currency)}</span>
                          <button className={iconBtn} aria-label={`Unlink ${b.label}`} onClick={() => setDeleting({ label: "Link", message: "The booking stays as it is; it is only removed from this day and its budget", path: `/itineraries/${id}/days/${d.id}/bookings/${b.bookingId}` })}><Trash2 size={14} strokeWidth={1.5} /></button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 [&>button]:print:hidden">
                    <button onClick={() => setEditing({ kind: "activity", day: d, activity: null })} className="flex cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline"><Plus size={14} strokeWidth={1.5} />Activity</button>
                    <button onClick={() => setEditing({ kind: "budget", day: d, budget: null })} className="flex cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline"><Plus size={14} strokeWidth={1.5} />Budget</button>
                    <button onClick={() => setEditing({ kind: "link", day: d })} className="flex cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline"><Plus size={14} strokeWidth={1.5} />Booking</button>
                    {dayTotal(d.id) !== undefined && (
                      <span className="ml-auto text-sm text-ink-2">Day total <span className="font-mono text-ink tabular-nums">{formatMoney(dayTotal(d.id), budget?.currency)}</span></span>
                    )}
                  </div>
                </div>
              </Card>
            ))
          )}
          {it.days.length > 0 && (
            <Button variant="secondary" className="print-hide w-full" icon={<Plus size={16} strokeWidth={1.5} />} onClick={() => setEditing({ kind: "day", day: null })}>Add day</Button>
          )}

          {/* ITN-14 intercity transport */}
          {it.days.length > 0 && (
            <section className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium">Intercity transport</h2>
                <Button size="sm" variant="secondary" className="print-hide" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setEditing({ kind: "transport", cost: null })}>Add</Button>
              </div>
              {it.transportCosts.length ? (
                <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
                  {it.transportCosts.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                      <span className="w-16 text-xs text-muted">Day {t.dayNumber ?? "–"}</span>
                      <span className="flex-1">{t.mode} · {cityName(t.fromCityId)} → {cityName(t.toCityId)}</span>
                      <span className="font-mono text-xs tabular-nums">{formatMoney(t.amount, t.currency)}</span>
                      <button className={iconBtn} aria-label="Edit transport" onClick={() => setEditing({ kind: "transport", cost: t })}><Pencil size={14} strokeWidth={1.5} /></button>
                      <button className={iconBtn} aria-label="Delete transport" onClick={() => setDeleting({ label: "Transport", message: `${t.mode} ${cityName(t.fromCityId)} → ${cityName(t.toCityId)} is removed`, path: `/transport-costs/${t.id}` })}><Trash2 size={14} strokeWidth={1.5} /></button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="print-hide mt-2 text-sm text-muted">Trains, buses or flights between cities go here</p>
              )}
            </section>
          )}
        </div>

        <aside className="print-plain grid content-start gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="text-sm text-ink-2">Total budget</p>
            <p className="mt-1 font-mono text-[28px] leading-tight font-medium tabular-nums">{budget ? formatMoney(budget.total, budget.currency) : "–"}</p>
            {budget && (
              <>
                <ul className="mt-5 grid gap-2 border-t border-line pt-4 text-sm">
                  {Object.entries(budget.byCategory).map(([key, value]) => (
                    <li key={key} className="flex justify-between">
                      <span className="text-ink-2">{categoryLabel(key)}</span>
                      <span className="font-mono tabular-nums">{formatMoney(value, budget.currency)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-muted">Converted to {budget.currency} with rates from {formatDate(budget.rateDate)}</p>
              </>
            )}
          </div>

          {it.cityGroups.length > 0 && (
            <div className="print-hide rounded-2xl border border-line bg-surface p-6">
              <p className="text-sm font-medium">Book for this trip</p>
              <ul className="mt-3 grid gap-3 text-sm">
                {it.cityGroups.map((g, gi) => {
                  const prev = it.cityGroups[gi - 1];
                  const fromAp = prev && airportOf(prev.cityId);
                  const toAp = airportOf(g.cityId);
                  return (
                    <li key={g.startDayId} className="border-t border-line pt-3 first:border-0 first:pt-0">
                      <p className="text-ink">{g.cityName}</p>
                      <p className="text-xs text-muted">{formatDate(g.startDate)} · {g.dayCount} {g.dayCount === 1 ? "night" : "nights"}</p>
                      <div className="mt-1.5 flex flex-wrap gap-x-4">
                        <Link className="flex items-center gap-1 text-brand-700 hover:underline" href={`/hotels?cityId=${g.cityId}&checkIn=${g.startDate}&checkOut=${addDaysIso(g.endDate, 1)}&guests=2&rooms=1`}><BedDouble size={14} strokeWidth={1.5} />Hotels</Link>
                        {fromAp && toAp && fromAp !== toAp && (
                          <Link className="flex items-center gap-1 text-brand-700 hover:underline" href={`/flights?tripType=one-way&from=${fromAp}&to=${toAp}&date=${g.startDate}&adults=1&children=0&infants=0`}><Plane size={14} strokeWidth={1.5} />Flights from {prev.cityName}</Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Forms are keyed so they reset for every open */}
      {editing?.kind === "link" && (
        <LinkBookingForm itineraryId={id} dayLabel={`day ${editing.day.dayNumber}`} onClose={() => setEditing(null)}
          onSubmit={submitWith((b) => api.post<Itinerary>(`/itineraries/${id}/days/${editing.day.id}/bookings`, b), "Booking linked")} />
      )}
      {editing?.kind === "trip" && <EditTrip open itinerary={it} onClose={() => setEditing(null)} onSubmit={submitWith((b) => api.patch<Itinerary>(`/itineraries/${id}`, b), "Trip details saved")} />}
      {editing?.kind === "day" && (
        <DayForm open day={editing.day} cities={cities ?? []} dayCount={it.days.length} onClose={() => setEditing(null)}
          onSubmit={submitWith((b) => (editing.day ? api.patch<Itinerary>(`/itineraries/${id}/days/${editing.day.id}`, b) : api.post<Itinerary>(`/itineraries/${id}/days`, b)), editing.day ? "Day saved" : "Day added")} />
      )}
      {editing?.kind === "activity" && (
        <ActivityForm open activity={editing.activity} cityId={editing.day.cityId} currencies={currencies} defaultCurrency={currency} onClose={() => setEditing(null)}
          onSubmit={submitWith((b) => (editing.activity ? api.patch<Itinerary>(`/activities/${editing.activity.id}`, b) : api.post<Itinerary>(`/itineraries/${id}/days/${editing.day.id}/activities`, b)), editing.activity ? "Activity saved" : "Activity added")} />
      )}
      {editing?.kind === "budget" && (
        <BudgetForm open budget={editing.budget} currencies={currencies} defaultCurrency={currency} onClose={() => setEditing(null)}
          onSubmit={submitWith((b) => (editing.budget ? api.patch<Itinerary>(`/budgets/${editing.budget.id}`, b) : api.post<Itinerary>(`/itineraries/${id}/days/${editing.day.id}/budgets`, b)), editing.budget ? "Budget saved" : "Budget added")} />
      )}
      {editing?.kind === "transport" && (
        <TransportForm open cost={editing.cost} days={it.days} cities={cities ?? []} currencies={currencies} defaultCurrency={currency} onClose={() => setEditing(null)}
          onSubmit={submitWith((b) => (editing.cost ? api.patch<Itinerary>(`/transport-costs/${editing.cost.id}`, b) : api.post<Itinerary>(`/itineraries/${id}/transport-costs`, b)), editing.cost ? "Transport saved" : "Transport added")} />
      )}

      <ConfirmModal open={!!deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} loading={busy} danger title={`Delete ${deleting?.label.toLowerCase()}?`} message={deleting?.message ?? ""} confirmText="Delete" />
      <ConfirmModal open={deleteTrip} onClose={() => setDeleteTrip(false)} onConfirm={onDeleteTrip} loading={busy} danger title="Delete this itinerary?" message="Its days, activities and budget entries are deleted too. Copies other travelers made are not affected" confirmText="Delete" />
    </FadeIn>
  );
}

export default function ItineraryPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <ItineraryDetail />
      </Container>
    </RequireAuth>
  );
}
