"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { Container } from "./Container";
import { Logo } from "./Logo";

type Col = { title: string; links: { href: string; label: string }[] };

/** Links follow the signed-in role so nobody is sent to a page they cannot open. */
function columnsFor(role?: string): Col[] {
  const traveler = role === "user";
  const account: Col["links"] = role
    ? [{ href: "/profile", label: "Profile" }, ...(traveler ? [{ href: "/bookings", label: "My bookings" }] : []), { href: "/notifications", label: "Notifications" }]
    : [{ href: "/login", label: "Log in" }, { href: "/register", label: "Sign up" }];
  return [
    {
      title: "Travel",
      links: [
        { href: "/flights", label: "Flights" },
        { href: "/hotels", label: "Hotels" },
        { href: traveler ? "/itineraries" : "/itineraries/explore", label: "Itineraries" },
      ],
    },
    { title: "Community", links: [{ href: "/blog", label: "Blog" }, { href: "/itineraries/explore", label: "Shared trips" }] },
    { title: "Account", links: account },
  ];
}

export function Footer() {
  const { user } = useAuth();
  const columns = columnsFor(user?.role);
  return (
    <footer className="mt-24 border-t border-line">
      <Container className="grid gap-10 py-12 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-2">Book flights and hotels and plan every day of your trip</p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="text-sm font-medium text-ink">{col.title}</p>
            <ul className="mt-3 grid gap-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-2 transition-colors hover:text-ink">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
      <Container className="flex flex-wrap justify-between gap-2 border-t border-line py-6 text-xs text-muted">
        <span>Software Project I · Team 1000 · GIU Winter 2026</span>
        <span>Payments in test mode</span>
      </Container>
    </footer>
  );
}
