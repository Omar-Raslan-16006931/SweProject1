import type { Metadata } from "next";
import { PublicItineraryView, type PublicView } from "@/components/itineraries/PublicItineraryView";
import { publicGet } from "@/lib/server-api";

/**
 * Rendering (REN): a public itinerary is the same for every visitor, so it is statically generated and
 * refreshed at most every 60 seconds (ISR). The copy button and the visitor's currency hydrate on the client.
 */
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const it = await publicGet<PublicView>(`/itineraries/public/${id}`, revalidate);
  return { title: it ? `${it.title} · Travel Platform` : "Itinerary · Travel Platform" };
}

export default async function PublicItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initial = await publicGet<PublicView>(`/itineraries/public/${id}`, revalidate);
  return <PublicItineraryView id={id} initial={initial} />;
}
