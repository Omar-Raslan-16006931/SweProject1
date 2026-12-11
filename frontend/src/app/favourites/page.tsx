"use client";

import { Heart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HotelStars } from "@/components/hotels/HotelStars";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Stagger } from "@/components/motion";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Pagination, Spinner, Tabs, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface Fav {
  type: "hotel" | "itinerary";
  targetId: string;
  savedAt: string;
  available: boolean;
  hotel?: { id: string; name: string; cityId: string; starClass: number; averageRating: number | null; ratingsCount: number; photo: string | null } | null;
  itinerary?: { id: string; title: string; countries: string[]; dayCount: number; startDate: string; author: string } | null;
}

/** BON-02 (bonus): my saved hotels and public itineraries. */
function Favourites() {
  const toast = useToast();
  const [type, setType] = useState<"all" | "hotel" | "itinerary">("all");
  const [page, setPage] = useState(1);
  const { data, setData, loading, error, reload } = useApi<Paginated<Fav>>("/favourites", { page, type: type === "all" ? undefined : type });

  const remove = async (f: Fav) => {
    try {
      await api.del(`/favourites/${f.type}/${f.targetId}`);
      if (data) setData({ ...data, items: data.items.filter((x) => x !== f), total: data.total - 1 });
      toast("Removed from favourites");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  return (
    <>
      <PageHeader title="Favourites" subtitle="Hotels and trips you saved" />
      <Tabs className="mb-6" value={type} onChange={(v) => { setType(v); setPage(1); }} options={[{ value: "all", label: "All" }, { value: "hotel", label: "Hotels" }, { value: "itinerary", label: "Itineraries" }]} />
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <EmptyState icon={<Heart size={24} strokeWidth={1.5} />} title="Nothing saved yet" message="Tap Save on a hotel or a public itinerary to keep it here" />
      ) : (
        <>
          <Stagger className="grid gap-3 sm:grid-cols-2">
            {data.items.map((f) => (
              <Card key={`${f.type}-${f.targetId}`} className="relative flex items-start gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{f.type === "hotel" ? "Hotel" : "Itinerary"} · saved {formatDate(f.savedAt)}</p>
                  {f.type === "hotel" && f.hotel ? (
                    <>
                      <Link href={`/hotels/${f.hotel.id}`} className="mt-1 block text-[16px] font-medium wrap-anywhere after:absolute after:inset-0">{f.hotel.name}</Link>
                      <div className="mt-1 flex items-center gap-2 text-sm text-ink-2"><HotelStars value={f.hotel.starClass} /> {f.hotel.averageRating ? `${f.hotel.averageRating} (${f.hotel.ratingsCount})` : "No ratings yet"}</div>
                    </>
                  ) : f.type === "itinerary" && f.itinerary ? (
                    <>
                      <Link href={`/itineraries/public/${f.itinerary.id}`} className="mt-1 block text-[16px] font-medium wrap-anywhere after:absolute after:inset-0">{f.itinerary.title}</Link>
                      <p className="mt-1 text-sm text-ink-2">{f.itinerary.countries.join(" · ")} · {f.itinerary.dayCount} days · by {f.itinerary.author}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-[15px] text-ink-2">No longer available</p>
                  )}
                  {!f.available && <Badge tone="neutral" className="mt-2">Unavailable</Badge>}
                </div>
                <button aria-label="Remove from favourites" onClick={() => remove(f)} className="relative z-10 flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-danger"><Trash2 size={16} strokeWidth={1.5} /></button>
              </Card>
            ))}
          </Stagger>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default function FavouritesPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Container className="py-12">
        <Favourites />
      </Container>
    </RequireAuth>
  );
}
