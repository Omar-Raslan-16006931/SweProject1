"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronDown, Heart, LogOut, Menu, PenLine, Ticket, User as UserIcon, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/types";
import { quick, spring } from "@/lib/motion";
import { Container } from "./Container";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { Logo } from "./Logo";

type NavLink = { href: string; label: string };

/** Each role sees only the pages it can use; the backend still enforces every role check. */
function linksFor(role?: Role): NavLink[] {
  if (role === "admin") return [{ href: "/admin", label: "Admin" }, { href: "/itineraries/explore", label: "Itineraries" }, { href: "/blog", label: "Blog" }];
  if (role === "airline_moderator") return [{ href: "/moderator/airline", label: "Dashboard" }, { href: "/flights", label: "Flights" }, { href: "/blog", label: "Blog" }];
  if (role === "hotel_moderator") return [{ href: "/moderator/hotel", label: "Dashboard" }, { href: "/hotels", label: "Hotels" }, { href: "/blog", label: "Blog" }];
  return [
    { href: "/flights", label: "Flights" },
    { href: "/hotels", label: "Hotels" },
    { href: role === "user" ? "/itineraries" : "/itineraries/explore", label: "Itineraries" },
    { href: "/blog", label: "Blog" },
  ];
}

const icon = { size: 18, strokeWidth: 1.5 };

function useUnreadCount(enabled: boolean, pathname: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api
      .get<{ unread: number }>("/notifications/unread-count")
      .then((r) => alive && setCount(r.unread ?? 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled, pathname]);
  return enabled ? count : 0;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const unread = useUnreadCount(!!user, pathname);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const onLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    router.push("/");
  };

  const links = linksFor(user?.role);
  // Most specific link wins, so /itineraries/explore does not also light up /itineraries
  const activeHref = links.map((l) => l.href).filter((h) => pathname === h || pathname.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === activeHref;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <Container className="flex h-16 items-center gap-10">
        <Logo />

        <nav className="hidden h-full items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={cn("relative flex h-full items-center text-[15px] transition-colors", isActive(l.href) ? "text-ink" : "text-ink-2 hover:text-ink")}>
              {l.label}
              {isActive(l.href) && <motion.span layoutId="nav-active" transition={spring} className="absolute inset-x-0 -bottom-px h-px bg-ink" />}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-5">
          <CurrencySwitcher />

          {user ? (
            <>
              <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative flex size-9 items-center justify-center text-ink-2 transition-colors hover:text-ink">
                <Bell {...icon} />
                <AnimatePresence>
                  {unread > 0 && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={quick} className="absolute top-1.5 right-1.5 size-2 rounded-full border-2 border-canvas bg-brand-600" />
                  )}
                </AnimatePresence>
              </Link>

              <div ref={menuRef} className="relative hidden md:block">
                <button onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} className="flex h-9 cursor-pointer items-center gap-1.5 text-[15px] text-ink">
                  {user.name.split(" ")[0]}
                  <motion.span animate={{ rotate: menuOpen ? 180 : 0 }} transition={spring} className="text-muted">
                    <ChevronDown size={16} strokeWidth={1.5} />
                  </motion.span>
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -2, transition: { duration: 0.12 } }}
                      transition={spring}
                      className="absolute right-0 mt-2 w-52 rounded-xl border border-line bg-surface p-1 shadow-float"
                    >
                      <div className="px-3 pt-2 pb-2.5">
                        <p className="truncate text-sm text-ink">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                      <div className="my-1 h-px bg-line" />
                      <MenuLink href="/profile" icon={<UserIcon {...icon} />} onClick={() => setMenuOpen(false)}>Profile</MenuLink>
                      {user.role === "user" && <MenuLink href="/bookings" icon={<Ticket {...icon} />} onClick={() => setMenuOpen(false)}>My bookings</MenuLink>}
                      {user.role === "user" && <MenuLink href="/blog/mine" icon={<PenLine {...icon} />} onClick={() => setMenuOpen(false)}>My posts</MenuLink>}
                      {user.role === "user" && <MenuLink href="/favourites" icon={<Heart {...icon} />} onClick={() => setMenuOpen(false)}>Favourites</MenuLink>}
                      <div className="my-1 h-px bg-line" />
                      <button onClick={onLogout} className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-sm text-ink-2 transition-colors hover:bg-raised hover:text-ink">
                        <LogOut {...icon} className="text-muted" />
                        Log out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-5 md:flex">
              <Link href="/login" className="text-[15px] text-ink-2 transition-colors hover:text-ink">Log in</Link>
              <ButtonLink href="/register" size="sm">Sign up</ButtonLink>
            </div>
          )}

          <button onClick={() => setMobileOpen((o) => !o)} className="flex size-9 cursor-pointer items-center justify-center text-ink md:hidden" aria-label="Menu" aria-expanded={mobileOpen}>
            {mobileOpen ? <X {...icon} /> : <Menu {...icon} />}
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={spring} className="border-t border-line md:hidden">
            <Container className="flex flex-col py-2">
              {[...links, ...(user ? [{ href: "/profile", label: "Profile" }, ...(user.role === "user" ? [{ href: "/bookings", label: "My bookings" }, { href: "/blog/mine", label: "My posts" }, { href: "/favourites", label: "Favourites" }] : [])] : [{ href: "/login", label: "Log in" }, { href: "/register", label: "Sign up" }])].map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="flex h-11 items-center text-[15px] text-ink">
                  {l.label}
                </Link>
              ))}
              {user && (
                <button onClick={() => void onLogout()} className="flex h-11 cursor-pointer items-center text-left text-[15px] text-ink-2">
                  Log out
                </button>
              )}
            </Container>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

function MenuLink({ href, icon, children, onClick }: { href: string; icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-ink-2 transition-colors hover:bg-raised hover:text-ink">
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}
