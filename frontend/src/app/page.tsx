"use client";

import { motion } from "framer-motion";
import { ArrowRight, BedDouble, CalendarDays, NotebookPen, Plane } from "lucide-react";
import Link from "next/link";
import { RecommendedFlights, RecommendedHotels } from "@/components/home/Recommended";
import { TripPreview } from "@/components/home/TripPreview";
import { Container } from "@/components/layout/Container";
import { Reveal } from "@/components/motion";
import { ButtonLink } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { softSpring } from "@/lib/motion";

const icon = { size: 18, strokeWidth: 1.5 };

const parts = [
  { href: "/flights", icon: <Plane {...icon} />, title: "Flights", text: "One-way or round trip, by cabin and passenger type, sorted by price or time" },
  { href: "/hotels", icon: <BedDouble {...icon} />, title: "Hotels", text: "Rooms free for your exact dates, with the full stay price and guest ratings" },
  { href: "/itineraries", icon: <CalendarDays {...icon} />, title: "Itineraries", text: "Day-by-day plans with activities and a budget, private or shared with others" },
  { href: "/blog", icon: <NotebookPen {...icon} />, title: "Blog", text: "Stories and tips from travelers, searchable by tag" },
];

const steps = [
  { n: "01", title: "Pick a seat or a room", text: "Search flights and hotels and see what is really available for your dates" },
  { n: "02", title: "It is held for 10 minutes", text: "Nobody else can take it while you read the airline or hotel policies and pay" },
  { n: "03", title: "Pay by card", text: "Your booking is confirmed right away and flight e-tickets are ready to download" },
];

const currencies = ["USD", "EUR", "GBP", "EGP", "AED", "SAR", "JPY"];

const enter = (delay: number) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { ...softSpring, delay } });

export default function HomePage() {
  const { user } = useAuth();

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line">
        <Container className="grid min-h-[calc(100dvh-4rem)] items-center gap-16 py-16 lg:grid-cols-[1fr_1fr] lg:py-20">
          <div className="max-w-[540px]">
            <motion.h1 {...enter(0)} className="text-[40px] leading-[1.05] font-medium tracking-[-0.03em] text-balance sm:text-[60px]">
              Book the trip, then plan every day of it
            </motion.h1>
            <motion.p {...enter(0.06)} className="mt-6 max-w-[34rem] text-lg leading-[1.6] text-ink-2">
              Flights and hotels with a 10-minute hold while you pay, and a day-by-day itinerary with a budget in your own currency
            </motion.p>
            <motion.div {...enter(0.12)} className="mt-10 flex flex-wrap items-center gap-6">
              <ButtonLink href="/flights" size="lg">Search flights</ButtonLink>
              <Link href={user ? "/itineraries" : "/register"} className="group inline-flex items-center gap-1.5 text-[15px] text-ink-2 transition-colors hover:text-ink">
                {user ? "Open my itineraries" : "Start planning a trip"}
                <ArrowRight size={16} strokeWidth={1.5} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...softSpring, delay: 0.15 }}>
            <TripPreview />
          </motion.div>
        </Container>
      </section>

      {/* Recommended */}
      <section className="py-16 sm:py-20">
        <Container className="grid gap-14">
          <RecommendedFlights title="Upcoming flights" limit={3} cta />
          <RecommendedHotels title="Top-rated hotels" limit={3} cta />
        </Container>
      </section>

      {/* What is in it */}
      <section className="py-24 sm:py-32">
        <Container>
          <Reveal className="grid gap-12 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">One place for the whole trip</h2>
              <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-2">From the first search to the last day of the plan, without switching sites</p>
            </div>
            <div className="grid border-t border-line sm:grid-cols-2">
              {parts.map((p, i) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className={`group flex gap-4 border-b border-line py-6 transition-colors sm:px-6 ${i % 2 === 0 ? "sm:border-r sm:pl-0" : ""}`}
                >
                  <span className="mt-0.5 text-muted transition-colors group-hover:text-brand-600">{p.icon}</span>
                  <span>
                    <span className="flex items-center gap-1.5 text-[15px] font-medium text-ink">
                      {p.title}
                      <ArrowRight size={14} strokeWidth={1.5} className="-translate-x-1 text-muted opacity-0 transition-[transform,opacity] group-hover:translate-x-0 group-hover:opacity-100" />
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-2">{p.text}</span>
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        </Container>
      </section>

      {/* How booking works */}
      <section className="border-y border-line bg-surface py-24 sm:py-32">
        <Container>
          <Reveal>
            <h2 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">How booking works</h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {steps.map((s) => (
                <li key={s.n} className="border-t border-ink pt-5">
                  <span className="font-mono text-xs text-muted">{s.n}</span>
                  <h3 className="mt-3 text-[17px] font-medium">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </Container>
      </section>

      {/* Currency */}
      <section className="py-24 sm:py-32">
        <Container>
          <Reveal className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-md">
              <h2 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">Budgets in your currency</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
                Pick a currency once and trip budgets are converted with the latest daily exchange rate
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {currencies.map((c) => (
                <li key={c} className="rounded-md border border-line bg-surface px-3 py-1.5 font-mono text-sm text-ink-2">{c}</li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
