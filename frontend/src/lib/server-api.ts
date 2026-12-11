const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

/**
 * Public GET for Server Components, sent without cookies so the result can be cached and shared (ISR).
 * Returns null when the backend says no (drafts, hidden or private content give 404) or is unreachable;
 * the page then renders the client view, which loads with the visitor's own session.
 */
export async function publicGet<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/api${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
