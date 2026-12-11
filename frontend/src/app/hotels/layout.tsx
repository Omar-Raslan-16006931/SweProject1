import type { ReactNode } from "react";

/**
 * Rendering (REN): search results depend on the query and on live seat/room availability,
 * so every request is rendered fresh (dynamic), never cached.
 */
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
