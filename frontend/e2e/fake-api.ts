import type { Page, Request } from "@playwright/test";

export type Role = "user" | "admin" | "airline_moderator" | "hotel_moderator";
type Reply = { status?: number; body?: unknown };
type Handler = { method: string; path: RegExp; reply: (req: Request, m: RegExpMatchArray) => Reply | Promise<Reply> };

export const ids = {
  user: "64b000000000000000000001",
  admin: "64b000000000000000000002",
  airlineMod: "64b000000000000000000003",
  hotelMod: "64b000000000000000000004",
  airline: "64c000000000000000000001",
  hotel: "64c000000000000000000002",
  other: "64b000000000000000000009",
};

export function userOf(role: Role, extra: Record<string, unknown> = {}) {
  const base = {
    user: { id: ids.user, name: "Omar Raslan", email: "omar@example.com", homePath: "/" },
    admin: { id: ids.admin, name: "Admin", email: "admin@travel.local", homePath: "/admin" },
    airline_moderator: { id: ids.airlineMod, name: "Demo Airline", email: "demo.airline@example.com", homePath: "/moderator/airline", airlineId: ids.airline },
    hotel_moderator: { id: ids.hotelMod, name: "Demo Hotel", email: "demo.hotel@example.com", homePath: "/moderator/hotel", hotelId: ids.hotel },
  }[role];
  return { airlineId: null, hotelId: null, role, status: "active", phone: null, preferredCurrency: "USD", mustChangePassword: false, createdAt: "2026-09-01T10:00:00.000Z", ...base, ...extra };
}

export const page1 = <T>(items: T[], total = items.length) => ({ items, page: 1, pageSize: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) });

export const reference = {
  cities: [
    { _id: "cairo", name: "Cairo", countryCode: "EG" },
    { _id: "dubai", name: "Dubai", countryCode: "AE" },
    { _id: "paris", name: "Paris", countryCode: "FR" },
  ],
  countries: [
    { _id: "EG", name: "Egypt", currency: "EGP" },
    { _id: "AE", name: "United Arab Emirates", currency: "AED" },
    { _id: "FR", name: "France", currency: "EUR" },
  ],
  airports: [
    { _id: "CAI", name: "Cairo International", cityId: "cairo", countryCode: "EG", timeZone: "Africa/Cairo" },
    { _id: "DXB", name: "Dubai International", cityId: "dubai", countryCode: "AE", timeZone: "Asia/Dubai" },
    { _id: "CDG", name: "Paris Charles de Gaulle", cityId: "paris", countryCode: "FR", timeZone: "Europe/Paris" },
  ],
  currencies: [{ _id: "USD", name: "US Dollar" }, { _id: "EGP", name: "Egyptian Pound" }, { _id: "EUR", name: "Euro" }],
  attractions: [{ _id: "att-1", name: "Giza Pyramids", cityId: "cairo" }, { _id: "att-2", name: "Egyptian Museum", cityId: "cairo" }],
};

export interface Recorded {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

/** Answers every /api call. Unknown routes get a 404 in the backend's error format and are listed in `unhandled`. */
export async function fakeApi(page: Page, role: Role | null, handlers: Handler[] = [], me: Record<string, unknown> = {}, fallback?: Handler) {
  const calls: Recorded[] = [];
  const unhandled: string[] = [];
  const all: Handler[] = [
    { method: "GET", path: /^\/auth\/me$/, reply: () => (role ? { body: userOf(role, me) } : { status: 401, body: { message: "Not authenticated", code: "UNAUTHORIZED" } }) },
    { method: "POST", path: /^\/auth\/refresh$/, reply: () => ({ status: 401, body: { message: "Session expired" } }) },
    { method: "POST", path: /^\/auth\/logout$/, reply: () => ({ body: { loggedOut: true } }) },
    { method: "GET", path: /^\/notifications\/unread-count$/, reply: () => ({ body: { unread: 2 } }) },
    { method: "GET", path: /^\/cities$/, reply: () => ({ body: reference.cities }) },
    { method: "GET", path: /^\/countries$/, reply: () => ({ body: reference.countries }) },
    { method: "GET", path: /^\/airports$/, reply: () => ({ body: reference.airports }) },
    { method: "GET", path: /^\/currencies$/, reply: () => ({ body: reference.currencies }) },
    { method: "GET", path: /^\/attractions$/, reply: () => ({ body: reference.attractions }) },
    ...handlers,
    // Recommended sections (flights, hotels, home): empty unless a test supplies its own
    { method: "GET", path: /^\/flights\/upcoming$/, reply: () => ({ body: [] }) },
    { method: "GET", path: /^\/hotels\/featured$/, reply: () => ({ body: [] }) },
    ...(fallback ? [fallback] : []),
  ];
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, "");
    let body: unknown = null;
    const ct = req.headers()["content-type"] ?? "";
    if (ct.includes("application/json")) body = req.postDataJSON();
    else if (req.postData()) body = "[multipart]";
    calls.push({ method: req.method(), path, query: Object.fromEntries(url.searchParams), body });
    for (const h of all) {
      const m = h.method === req.method() ? path.match(h.path) : null;
      if (m) {
        const r = await h.reply(req, m);
        return route.fulfill({ status: r.status ?? 200, contentType: "application/json", body: JSON.stringify(r.body ?? {}) });
      }
    }
    unhandled.push(`${req.method()} ${path}`);
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "Route not found", code: "NOT_FOUND" }) });
  });
  return { calls, unhandled, last: (method: string, re: RegExp) => [...calls].reverse().find((c) => c.method === method && re.test(c.path)) };
}

/** Collects uncaught page errors and console errors. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  return errors;
}
