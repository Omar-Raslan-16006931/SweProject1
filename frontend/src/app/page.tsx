"use client";

import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Hotel, Map, Plane } from "lucide-react";
import Link from "next/link";
import { Stagger } from "@/components/motion";
import { Container } from "@/components/layout/Container";
import { ButtonLink, Card } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { softSpring } from "@/lib/motion";

const features = [
  { href: "/flights", icon: Plane, title: "Flights", text: "Search one-way or round-trip flights and book seats in minutes." },
  { href: "/hotels", icon: Hotel, title: "Hotels", text: "Find rooms for your dates, compare prices and ratings." },
  { href: "/itineraries", icon: Map, title: "Itineraries", text: "Plan your trip day by day with activities and a budget." },
  { href: "/blog", icon: BookOpen, title: "Blog", text: "Read travel stories and share your own." },
];

export default function HomePage() {
  const { user } = useAuth();

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 -top-40 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--color-brand-100),transparent)]" />
        <Container className="relative pt-24 pb-20 text-center sm:pt-32">
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={softSpring}
            className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl"
          >
            Your whole trip, <span className="text-brand-500">in one calm place.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...softSpring, delay: 0.08 }}
            className="mx-auto mt-5 max-w-xl text-lg text-muted"
          >
            Book flights and hotels, plan every day, and keep your budget in your own currency.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...softSpring, delay: 0.16 }}
            className="mt-9 flex flex-wrap justify-center gap-3"
          >
            <ButtonLink href="/flights" size="lg" icon={<Plane size={18} />}>Find flights</ButtonLink>
            <ButtonLink href={user ? "/itineraries" : "/register"} size="lg" variant="secondary">
              {user ? "My itineraries" : "Create account"}
            </ButtonLink>
          </motion.div>
        </Container>
      </section>

      <Container>
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ href, icon: Icon, title, text }) => (
            <Link key={href} href={href} className="contents">
              <Card hover className="group p-6">
                <Icon size={26} strokeWidth={1.75} className="text-brand-500" />
                <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-[15px] text-muted">{text}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600">
                  Open
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Card>
            </Link>
          ))}
        </Stagger>
      </Container>
    </>
  );
}
