"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { HotelInfo } from "@/components/moderator/hotel/HotelInfo";
import { HotelPolicies } from "@/components/moderator/hotel/HotelPolicies";
import { HotelReservations } from "@/components/moderator/hotel/HotelReservations";
import { HotelReviews } from "@/components/moderator/hotel/HotelReviews";
import { HotelRooms } from "@/components/moderator/hotel/HotelRooms";
import { FadeIn } from "@/components/motion";
import { ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import type { Hotel } from "@/lib/hotels";
import { useApi } from "@/lib/use-api";

type Tab = "reservations" | "rooms" | "reviews" | "details" | "policies";

/** Hotel moderator dashboard: reservations, rooms and availability, hotel details and photos, policies. */
function HotelDashboard({ hotelId }: { hotelId: string }) {
  const [tab, setTab] = useState<Tab>("reservations");
  const { data: hotel, setData, loading, error, reload } = useApi<Hotel>(`/hotels/${hotelId}`);

  if (loading) return <Spinner className="py-32" />;
  if (error || !hotel) return <ErrorState message={error ?? "Hotel not found"} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title={hotel.name}
        subtitle="Hotel dashboard"
        action={
          <Link href={`/hotels/${hotelId}`} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
            View public page
            <ExternalLink size={14} strokeWidth={1.5} />
          </Link>
        }
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: "reservations", label: "Reservations" },
          { value: "rooms", label: "Rooms" },
          { value: "reviews", label: "Reviews" },
          { value: "details", label: "Details" },
          { value: "policies", label: "Policies" },
        ]}
      />
      <FadeIn key={tab}>
        {tab === "reservations" && <HotelReservations hotelId={hotelId} />}
        {tab === "rooms" && <HotelRooms hotelId={hotelId} />}
        {tab === "reviews" && <HotelReviews hotelId={hotelId} />}
        {tab === "details" && <HotelInfo hotel={hotel} onSaved={setData} />}
        {tab === "policies" && <HotelPolicies key={hotel.checkInTime + hotel.cancellationPolicy.length} hotel={hotel} onSaved={setData} />}
      </FadeIn>
    </>
  );
}

function Content() {
  const { user } = useAuth();
  if (!user) return null;
  if (!user.hotelId) return <ErrorState message="Your account is not linked to a hotel yet. Ask an administrator to assign one" />;
  return <HotelDashboard hotelId={user.hotelId} />;
}

export default function HotelModeratorPage() {
  return (
    <RequireAuth roles={["hotel_moderator"]}>
      <Container className="py-12">
        <Content />
      </Container>
    </RequireAuth>
  );
}
