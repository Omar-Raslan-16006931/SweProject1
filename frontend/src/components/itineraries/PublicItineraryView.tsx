"use client";

import { FavouriteButton } from "@/components/favourites/FavouriteButton";
import { ArrowLeft, Clock, Copy, FileDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { FadeIn } from "@/components/motion";
import { Alert, Button, ButtonLink, Card, ErrorState, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { formatDate, formatMoney } from "@/lib/format";
import { categoryLabel, type BudgetSummary, type Itinerary } from "@/lib/itineraries";
import { useApi } from "@/lib/use-api";
import { ReportButton } from "@/components/blog/ReportButton";

export type PublicView = Itinerary & { budgetSummary: BudgetSummary | null; budgetSummaryError?: string };

/** ITN-21: read-only public itinerary with its author and budget; signed-in travelers can copy it. */
function PublicItinerary({ id, initial }: { id: string; initial: PublicView | null }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { currency } = useCurrency();
  // The server copy (ISR) is priced in the platform currency; the client refetches in the visitor's currency.
  const { data, loading, error, reload } = useApi<PublicView>(`/itineraries/public/${id}`, { currency });
  const it = data ?? initial;
  const [copying, setCopying] = useState(false);

  const copy = async () => {
    setCopying(true);
    try {
      const created = await api.post<{ id: string }>(`/itineraries/${id}/clone`);
      toast("Copied to your itineraries");
      router.push(`/itineraries/${created.id}`);
    } catch (err) {
      toast(errorMessage(err), "error");
      setCopying(false);
    }
  };

  if (loading && !it) return <Spinner className="py-32" />;
  if (!it) return <ErrorState message={error ?? "Itinerary not found"} onRetry={reload} />;

  const mine = user?.id === it.author.id;
  const b = it.budgetSummary;

  return (
    <FadeIn>
      <Link href="/itineraries/explore" className="print-hide inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Explore
      </Link>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted">{it.countries.join(" · ")}</p>
          <h1 className="mt-2 text-[32px] leading-tight font-medium tracking-[-0.02em] wrap-anywhere">{it.title}</h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {formatDate(it.startDate)} · {it.dayCount} {it.dayCount === 1 ? "day" : "days"} · by <Link href={`/blog/authors/${it.author.id}`} className="hover:underline">{it.author.name}</Link>
          </p>
          {!mine && <div className="print-hide mt-2"><ReportButton targetType="itinerary" targetId={it.id} ownerId={it.author.id} /></div>}
        </div>
        <div className="print-hide flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => window.print()} icon={<FileDown size={16} strokeWidth={1.5} />}>PDF</Button>
        {!mine && <FavouriteButton type="itinerary" targetId={it.id} />}
        {mine ? (
          <ButtonLink href={`/itineraries/${it.id}`} variant="secondary">Edit my itinerary</ButtonLink>
        ) : user?.role === "user" ? (
          <Button loading={copying} onClick={copy} icon={<Copy size={16} strokeWidth={1.5} />}>Copy to my itineraries</Button>
        ) : !user ? (
          <ButtonLink href={`/login?next=${encodeURIComponent(`/itineraries/public/${it.id}`)}`} variant="secondary">Log in to copy</ButtonLink>
        ) : null}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-4">
          {it.days.map((d) => (
            <Card key={d.id} className="p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[17px] font-medium">Day {d.dayNumber} · {d.cityName}</h2>
                <span className="text-xs text-muted">{formatDate(d.date)}</span>
              </div>
              {d.notes && <p className="mt-2 text-sm whitespace-pre-line text-ink-2">{d.notes}</p>}
              {d.activities.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {d.activities.map((a) => (
                    <li key={a.id} className="flex items-start gap-4 py-3 text-sm">
                      <span className="flex w-12 font-mono text-xs text-muted tabular-nums">{a.time ?? <Clock size={14} strokeWidth={1.5} aria-label="No time set" />}</span>
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        {a.name}
                        {a.description && <span className="mt-0.5 block text-ink-2">{a.description}</span>}
                        {a.images.length > 0 && (
                          <span className="mt-2 flex flex-wrap gap-2">
                            {a.images.map((im) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img key={im.id} src={im.url} alt="" className="size-16 rounded-lg border border-line object-cover" />
                            ))}
                          </span>
                        )}
                      </span>
                      {a.cost != null && <span className="font-mono text-xs text-ink-2 tabular-nums">{formatMoney(a.cost, a.currency ?? undefined)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="text-sm text-ink-2">Estimated budget</p>
            {b ? (
              <>
                <p className="mt-1 font-mono text-[28px] leading-tight font-medium tabular-nums">{formatMoney(b.total, b.currency)}</p>
                <ul className="mt-5 grid gap-2 border-t border-line pt-4 text-sm">
                  {Object.entries(b.byCategory).map(([k, v]) => (
                    <li key={k} className="flex justify-between"><span className="text-ink-2">{categoryLabel(k)}</span><span className="font-mono tabular-nums">{formatMoney(v, b.currency)}</span></li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="mt-3"><Alert tone="info">{it.budgetSummaryError ?? "Budget not available"}</Alert></div>
            )}
          </div>
        </aside>
      </div>
    </FadeIn>
  );
}

export function PublicItineraryView({ id, initial }: { id: string; initial: PublicView | null }) {
  return (
    <Container className="py-12">
      <PublicItinerary id={id} initial={initial} />
    </Container>
  );
}
