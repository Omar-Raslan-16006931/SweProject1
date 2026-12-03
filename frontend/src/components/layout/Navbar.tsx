"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronDown, LogOut, Menu, Plane, User as UserIcon, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";
import { Container } from "./Container";
import { CurrencySwitcher } from "./CurrencySwitcher";

const links = [
  { href: "/flights", label: "Flights" },
  { href: "/hotels", label: "Hotels" },
  { href: "/itineraries", label: "Itineraries" },
  { href: "/blog", label: "Blog" },
];

function useUnreadCount(enabled: boolean, pathname: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api
      .get<{ count?: number; unread?: number }>("/notifications/unread-count")
      .then((r) => alive && setCount(r.count ?? r.unread ?? 0))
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
    await logout();
    router.push("/");
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/70 backdrop-blur-xl backdrop-saturate-150">
      <Container className="flex h-16 items-center gap-6">
        <Link href="/" className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
          <Plane size={20} className="text-brand-500" />
          Travel Platform
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={cn("relative rounded-lg px-3 py-1.5 text-[15px] transition-colors", isActive(l.href) ? "text-ink" : "text-muted hover:text-ink")}>
              {isActive(l.href) && <motion.span layoutId="nav-active" transition={spring} className="absolute inset-0 rounded-lg bg-brand-50" />}
              <span className="relative">{l.label}</span>
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <CurrencySwitcher />

          {user ? (
            <>
              <Link href="/notifications" aria-label="Notifications" className="relative text-muted transition-colors hover:text-ink">
                <Bell size={20} />
                <AnimatePresence>
                  {unread > 0 && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="absolute -top-1.5 -right-2 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold text-white">
                      {unread > 9 ? "9+" : unread}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>

              <div ref={menuRef} className="relative hidden md:block">
                <button onClick={() => setMenuOpen((o) => !o)} className="flex cursor-pointer items-center gap-1.5 text-[15px] font-medium text-ink">
                  {user.name.split(" ")[0]}
                  <motion.span animate={{ rotate: menuOpen ? 180 : 0 }} transition={spring} className="text-muted">
                    <ChevronDown size={16} />
                  </motion.span>
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={spring}
                      style={{ transformOrigin: "top right" }}
                      className="absolute right-0 mt-3 w-52 overflow-hidden rounded-2xl border border-line bg-white/90 p-1.5 shadow-lift backdrop-blur-xl"
                    >
                      <MenuLink href="/profile" icon={<UserIcon size={17} />} onClick={() => setMenuOpen(false)}>Profile</MenuLink>
                      <MenuLink href="/bookings" icon={<Plane size={17} />} onClick={() => setMenuOpen(false)}>My bookings</MenuLink>
                      <button onClick={onLogout} className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[15px] text-danger hover:bg-red-50">
                        <LogOut size={17} />
                        Log out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/login" className="px-3 text-[15px] font-medium text-ink hover:text-brand-600">Log in</Link>
              <ButtonLink href="/register" size="sm">Sign up</ButtonLink>
            </div>
          )}

          <button onClick={() => setMobileOpen((o) => !o)} className="cursor-pointer text-ink md:hidden" aria-label="Menu">
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden border-t border-line md:hidden">
            <Container className="flex flex-col py-3">
              {[...links, ...(user ? [{ href: "/profile", label: "Profile" }, { href: "/bookings", label: "My bookings" }] : [{ href: "/login", label: "Log in" }, { href: "/register", label: "Sign up" }])].map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="rounded-lg px-2 py-2.5 text-[15px] text-ink">
                  {l.label}
                </Link>
              ))}
              {user && (
                <button onClick={() => { setMobileOpen(false); void onLogout(); }} className="cursor-pointer rounded-lg px-2 py-2.5 text-left text-[15px] text-danger">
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

function MenuLink({ href, icon, children, onClick }: { href: string; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[15px] text-ink hover:bg-brand-50">
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}
