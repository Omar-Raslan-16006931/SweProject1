"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

/**
 * Protects a page. Logged-out visitors are sent to /login and come back after logging in.
 *
 * <RequireAuth>...page...</RequireAuth>
 * <RequireAuth roles={["admin"]}>...admin page...</RequireAuth>
 */
export function RequireAuth({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
    else if (user.mustChangePassword && pathname !== "/change-password") router.replace("/change-password");
    else if (roles && !roles.includes(user.role)) router.replace(user.homePath || "/");
  }, [loading, user, roles, router, pathname]);

  if (loading || !user || (roles && !roles.includes(user.role))) return <Spinner className="py-32" />;
  return <>{children}</>;
}
