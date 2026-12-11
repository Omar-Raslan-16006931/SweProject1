import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fakeApi, ids, page1, watchErrors, type Role } from "./fake-api";

const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const LONG = "Supercalifragilisticexpialidocious".repeat(6); // 204 chars, no spaces: worst case for wrapping

const IT = "64d000000000000000000001";
const POST = "651000000000000000000001";
const F = "657000000000000000000001";
const itinerary = {
  id: IT, title: LONG, countries: ["EG"], startDate: "2026-12-20", endDate: "2026-12-20", dayCount: 1, visibility: "Public", hidden: false,
  author: { id: ids.user, name: "Omar Raslan" }, clonedFrom: null, transportCosts: [], budgetSummary: null, budgetSummaryError: "Exchange rates unavailable",
  days: [{ id: "64e000000000000000000001", dayNumber: 1, date: "2026-12-20", cityId: "cairo", cityName: "Cairo", notes: LONG, budgets: [], activities: [{ id: "64f000000000000000000001", name: LONG, description: LONG, time: null, cost: 999999999.99, currency: "EGP", images: [] }] }],
  cityGroups: [{ cityId: "cairo", cityName: "Cairo", startDayNumber: 1, endDayNumber: 1, startDayId: "64e000000000000000000001", dayCount: 1, startDate: "2026-12-20", endDate: "2026-12-20" }],
};
const end = (airport: string, local: string) => ({ airport, name: `${airport} International`, cityId: "cairo", countryCode: "EG", timeZone: "Africa/Cairo", localTime: local, utc: "2026-12-20T06:00:00.000Z" });
const flight = { id: F, flightNumber: "QA101", status: "Scheduled", airline: null, departure: end("CAI", "2026-12-20T08:00"), arrival: end("DXB", "2026-12-20T12:30"), durationMinutes: 210, cabins: [{ id: "658000000000000000000001", class: "Economy", price: 220, seats: 150, seatsRemaining: 148, freeBags: 1, maxBagWeightKg: 23 }], baggagePolicy: null, cancellationPolicy: [], bookable: true };
const post = { id: POST, title: LONG, body: LONG, author: { id: ids.other, name: LONG }, date: "2026-12-01T10:00:00.000Z", status: "Published", hidden: false, tags: ["x".repeat(30)], images: [], likeCount: 0, commentCount: 1, likedByMe: false, comments: page1([{ id: "652000000000000000000001", author: { id: ids.other, name: "Sara" }, body: LONG, createdAt: "2026-12-02T10:00:00.000Z" }]) };
const hotel = { id: ids.hotel, name: LONG, address: LONG, cityId: "cairo", countryCode: "EG", description: LONG, photos: [], starClass: 4, amenities: ["WiFi"], checkInTime: "14:00", checkOutTime: "12:00", cancellationPolicy: [], active: true, averageRating: null, ratingsCount: 0 };
const airline = { id: ids.airline, name: "Demo Air", code: "DA", logoUrl: null, active: true, baggagePolicy: null, cancellationTiers: [] };

const pages: [Role | null, string][] = [
  [null, "/"], [null, "/login"], [null, "/register"], [null, "/flights"], [null, "/hotels"], [null, "/blog"], [null, `/blog/${POST}`], [null, "/itineraries/explore"], [null, `/itineraries/public/${IT}`], [null, "/this-page-does-not-exist"],
  ["user", "/"], ["user", "/itineraries"], ["user", `/itineraries/${IT}`], ["user", "/blog/new"], ["user", "/blog/mine"], ["user", "/bookings"], ["user", "/profile"], ["user", "/notifications"], ["user", `/blog/${POST}`],
  ["admin", "/admin"], ["airline_moderator", "/moderator/airline"], ["airline_moderator", `/moderator/airline/flights/${F}`], ["hotel_moderator", "/moderator/hotel"],
];

async function setup(page: Page, role: Role | null) {
  return fakeApi(page, role, [
    { method: "GET", path: new RegExp(`^/itineraries/(public/)?${IT}$`), reply: () => ({ body: itinerary }) },
    { method: "GET", path: /budget-summary$/, reply: () => ({ body: { currency: "USD", rateDate: "2026-12-10", byCategory: { food: 123456789.12 }, byDay: [], total: 123456789.12 } }) },
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post }) },
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight }) },
    { method: "GET", path: /^\/flights\/[^/]+\/bookings$/, reply: () => ({ body: { ...page1([]), seatsRemaining: [] } }) },
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}$`), reply: () => ({ body: hotel }) },
    { method: "GET", path: new RegExp(`^/airlines/${ids.airline}$`), reply: () => ({ body: airline }) },
    { method: "GET", path: /^\/(flight|hotel)-bookings$/, reply: () => ({ body: { counts: { upcoming: 0, past: 0, cancelled: 0 }, ...page1([]) } }) },
  ], {}, { method: "GET", path: /.*/, reply: () => ({ body: page1([]) }) });
}

for (const width of [375, 1280]) {
  for (const [role, path] of pages) {
    test(`${width}px ${role ?? "guest"} ${path}: no overflow, no errors, no serious a11y issues`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const errors = watchErrors(page);
      await setup(page, role);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
      await page.addScriptTag({ content: axe });
      const violations = await page.evaluate(async () => {
        // @ts-expect-error injected
        const r = await window.axe.run(document, { resultTypes: ["violations"] });
        return r.violations.filter((v: { impact: string }) => v.impact === "critical" || v.impact === "serious").map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      });
      expect(violations, "axe serious/critical").toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
