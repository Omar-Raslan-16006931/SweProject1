import type { ReactNode } from "react";

/**
 * Rendering (REN): private, per-user data behind a login, so it is rendered on every request (dynamic)
 * and never cached or shared between visitors.
 */
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
