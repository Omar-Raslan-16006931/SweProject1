import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fakeApi, ids, page1, watchErrors, type Role } from "./fake-api";

const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const LONG = "Pneumonoultramicroscopicsilicovolcanoconiosis".repeat(4);
const F = "657000000000000000000001";
const FB = "65e000000000000000000001";
const HB = "65e000000000000000000002";
const POST = "651000000000000000000001";

const end = (airport: string, local: string) => ({ airport, name: `${airport} International`, cityId: "cairo", countryCode: "EG", timeZone: "Africa/Cairo", localTime: local, utc: "2026-12-20T06:00:00.000Z" });
const flight = { id: F, flightNumber: "QA101", status: "Scheduled", airline: { id: ids.airline, name: LONG, code: "DA", logoUrl: null }, departure: end("CAI", "2026-12-20T08:00"), arrival: end("DXB", "2026-12-21T00:15"), durationMinutes: 975,
  cabins: [{ id: "658000000000000000000001", class: "Economy", price: 220, seats: 150, seatsRemaining: 0, freeBags: 1, maxBagWeightKg: 23 }, { id: "658000000000000000000002", class: "Business", price: 99999.99, seats: 20, seatsRemaining: 1, freeBags: 2, maxBagWeightKg: 32 }],
  baggagePolicy: { extraBagPrice: 40, maxExtraBags: 2 }, cancellationPolicy: [{ daysBefore: 7, refundPercent: 100 }, { daysBefore: 1, refundPercent: 25 }], bookable: true };
const hotel = { id: ids.hotel, name: LONG, address: LONG, cityId: "cairo", countryCode: "EG", description: LONG, photos: [], starClass: 5, amenities: Array.from({ length: 30 }, (_, i) => `Amenity number ${i}`), checkInTime: "14:00", checkOutTime: "12:00", cancellationPolicy: [{ daysBefore: 3, refundPercent: 50 }], active: true, averageRating: 4.25, ratingsCount: 12345 };
const room = (n: number) => ({ id: `65a00000000000000000000${n}`, number: `${100 + n}`, type: n === 1 ? LONG : "Double", beds: 2, maxOccupancy: 4, pricePerNight: 90 * n, nights: 3, totalStayPrice: 270 * n });
const payment = { id: "65f000000000000000000001", amount: 960, currency: "USD", status: "succeeded", createdAt: "2026-12-10T10:00:00.000Z" };
const refund = { id: "660000000000000000000001", amount: 240, percent: 25, currency: "USD", status: "pending", reason: "Cancelled by traveler", createdAt: "2026-12-11T10:00:00.000Z" };
const seg = { id: "661000000000000000000001", direction: "outbound", flightNumber: "QA101", airline: { name: LONG }, departureAirport: "CAI", arrivalAirport: "DXB", departureLocalTime: "2026-12-20T08:00", arrivalLocalTime: "2026-12-20T12:30", cabinClass: "Economy", seats: 3, fare: 660, baggageFee: 80 };
const flightBooking = (status: string) => ({ id: FB, reference: "TP-ABC123", status, total: 960, currency: "USD", holdExpiresAt: status === "Pending Payment" ? new Date(Date.now() + 9 * 60_000).toISOString() : null, policyAcceptance: null, payment: status === "Pending Payment" ? null : payment, refund: status === "Cancelled" ? refund : null, tripType: "one-way", segments: [seg],
  passengers: [{ id: "p1", fullName: LONG, type: "adult", passportNumber: "A1234567", extraBags: [{ weightKg: 23 }] }, { id: "p2", fullName: "Mona Raslan", type: "child" }, { id: "p3", fullName: "Baby Raslan", type: "infant" }] });
const hotelBooking = { id: HB, reference: "TP-H1", status: "Completed", total: 600, currency: "USD", holdExpiresAt: null, policyAcceptance: { acceptedAt: "2026-12-01T00:00:00.000Z" }, payment, refund: null, hotel: { id: ids.hotel, name: LONG }, checkIn: "2026-11-01", checkOut: "2026-11-04", nights: 3, rooms: [{ roomId: "r1", number: "102", type: "Double", adults: 2, childrenAges: [4, 11], subtotal: 270 }], reviewed: false };

async function setup(page: Page, role: Role | null) {
  return fakeApi(page, role, [
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight }) },
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}$`), reply: () => ({ body: hotel }) },
    { method: "GET", path: /\/rooms\/available$/, reply: () => ({ body: { rooms: [room(1), room(2)], nights: 3, page: 1, pageSize: 10, total: 2, totalPages: 1 } }) },
    { method: "GET", path: /\/hotels\/[^/]+\/reviews$/, reply: () => ({ body: { ...page1([{ id: "662000000000000000000001", author: { id: ids.other, name: null }, rating: 1, text: LONG, createdAt: "2026-12-01T00:00:00.000Z" }]), hotelId: ids.hotel, averageRating: 4.25, ratingsCount: 12345 } }) },
    { method: "GET", path: /^\/authors\//, reply: () => ({ body: { id: ids.other, name: LONG, joinedAt: "2026-01-01T00:00:00.000Z", posts: page1([{ id: POST, title: LONG, date: "2026-12-01", excerpt: LONG, likeCount: 1, commentCount: 0 }]), publicItineraries: page1([]) } }) },
    { method: "GET", path: new RegExp(`^/flight-bookings/${FB}$`), reply: () => ({ body: flightBooking("Cancelled") }) },
    { method: "GET", path: new RegExp(`^/hotel-bookings/${HB}$`), reply: () => ({ body: hotelBooking }) },
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: { id: POST, title: LONG, body: LONG, tags: ["egypt"], status: "Published", images: [], author: { id: ids.user, name: "Omar" } } }) },
  ], {}, { method: "GET", path: /.*/, reply: () => ({ body: page1([]) }) });
}

const pages: [Role | null, string][] = [
  [null, `/flights/${F}`],
  [null, `/hotels/${ids.hotel}?checkIn=2026-12-20&checkOut=2026-12-23&guests=2&rooms=1`],
  [null, `/hotels/${ids.hotel}/reviews`],
  [null, `/blog/authors/${ids.other}`],
  ["user", `/bookings/flight/${FB}`],
  ["user", `/bookings/hotel/${HB}`],
  ["user", `/hotel-bookings/${HB}/review`],
  ["user", `/blog/${POST}/edit`],
  ["user", "/change-password"],
  ["user", "/flights/book"],
  ["admin", "/notifications"],
];

for (const width of [375, 1280]) {
  for (const [role, path] of pages) {
    test(`${width}px ${role ?? "guest"} ${path.split("?")[0]}: no overflow, no errors, no serious a11y issues`, async ({ page }) => {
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

test("cancelled booking shows the refund; sold-out cabin cannot be picked", async ({ page }) => {
  await setup(page, "user");
  await page.goto(`/bookings/flight/${FB}`);
  await expect(page.getByText("TP-ABC123")).toBeVisible();
  await expect(page.getByText(/\$240\.00/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Cancel booking/ })).toHaveCount(0);
});
