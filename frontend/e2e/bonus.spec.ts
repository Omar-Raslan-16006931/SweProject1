import { expect, test } from "@playwright/test";
import { fakeApi, ids, page1, watchErrors } from "./fake-api";

/** Bonus features: HTL-26 review replies, BON-02 favourites, BON-01 analytics, ITN-27 linked bookings, BLG-13 itinerary on a post. */

const R1 = "660000000000000000000001";
const IT = "64d000000000000000000001";
const D1 = "64e000000000000000000001";
const FB = "659000000000000000000001";
const hotel = { id: ids.hotel, name: "Demo Nile Hotel", address: "1 Corniche", cityId: "cairo", countryCode: "EG", description: "", photos: [], starClass: 4, amenities: [], checkInTime: "14:00", checkOutTime: "12:00", cancellationPolicy: [], active: true, averageRating: 4, ratingsCount: 1 };
const review = (reply: unknown = null) => ({ id: R1, author: { id: ids.user, name: "Mona" }, rating: 4, text: "Lovely view", hidden: false, reply, createdAt: "2026-11-20T10:00:00.000Z" });

test("HTL-26: hotel moderator replies, edits nothing empty, then removes the reply", async ({ page }) => {
  const errors = watchErrors(page);
  const api = await fakeApi(page, "hotel_moderator", [
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}$`), reply: () => ({ body: hotel }) },
    { method: "GET", path: /\/reservations$/, reply: () => ({ body: page1([]) }) },
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}/reviews$`), reply: () => ({ body: { ...page1([review()]), averageRating: 4, ratingsCount: 1 } }) },
    { method: "PUT", path: new RegExp(`^/reviews/${R1}/reply$`), reply: (r) => ({ body: review({ text: (r.postDataJSON() as { text: string }).text, repliedAt: "2026-12-11T10:00:00.000Z" }) }) },
    { method: "DELETE", path: new RegExp(`^/reviews/${R1}/reply$`), reply: () => ({ body: review() }) },
  ]);
  await page.goto("/moderator/hotel");
  await page.getByRole("tab", { name: "Reviews" }).click();
  await expect(page.getByText("Lovely view")).toBeVisible();

  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByRole("button", { name: "Publish reply" }).click();
  await expect(page.getByText("Write a reply first")).toBeVisible();
  expect(api.calls.filter((c) => c.method === "PUT")).toEqual([]);

  await page.getByLabel("Your reply").fill("  Thank you, Mona  ");
  await page.getByRole("button", { name: "Publish reply" }).click();
  await expect(page.getByText("Thank you, Mona")).toBeVisible();
  expect(api.last("PUT", /reply$/)!.body).toEqual({ text: "Thank you, Mona" });

  await page.getByRole("button", { name: "Remove reply" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByRole("button", { name: "Reply", exact: true })).toBeVisible();
  expect(api.last("DELETE", /reply$/)).toBeTruthy();
  expect(errors).toEqual([]);
});

test("BON-02: favourites list filters by type and removes an item", async ({ page }) => {
  const item = { type: "hotel", targetId: ids.hotel, savedAt: "2026-12-01T10:00:00.000Z", available: true, hotel: { id: ids.hotel, name: "Demo Nile Hotel", cityId: "cairo", starClass: 4, averageRating: 4, ratingsCount: 1, photo: null } };
  const api = await fakeApi(page, "user", [
    { method: "GET", path: /^\/favourites$/, reply: () => ({ body: page1([item]) }) },
    { method: "DELETE", path: new RegExp(`^/favourites/hotel/${ids.hotel}$`), reply: () => ({ body: { removed: true } }) },
  ]);
  await page.goto("/favourites");
  await expect(page.getByRole("link", { name: "Demo Nile Hotel" })).toHaveAttribute("href", `/hotels/${ids.hotel}`);
  await page.getByRole("tab", { name: "Itineraries" }).click();
  await expect.poll(() => api.last("GET", /^\/favourites$/)?.query.type).toBe("itinerary");
  await page.getByRole("tab", { name: "All" }).click();
  await page.getByRole("button", { name: "Remove from favourites" }).click();
  await expect.poll(() => api.last("DELETE", /^\/favourites\//)?.path).toBe(`/favourites/hotel/${ids.hotel}`);
});

test("BON-01: admin analytics shows totals per provider and blocks a reversed range", async ({ page }) => {
  const api = await fakeApi(page, "admin", [
    { method: "GET", path: /^\/admin\/accounts$/, reply: () => ({ body: page1([]) }) },
    { method: "GET", path: /^\/admin\/(airlines|hotels|bookings|reports|audit-logs)$/, reply: () => ({ body: page1([]) }) },
    {
      method: "GET", path: /^\/admin\/analytics$/, reply: () => ({
        body: {
          from: "2026-11-12", to: "2026-12-11", currency: "EGP",
          totals: { flightBookings: 3, hotelBookings: 2, revenue: 9000, refunds: 1000, net: 8000 },
          airlines: [{ id: ids.airline, name: "Pharaoh Air", code: "PH", active: true, bookings: 3, cancelled: 1, seats: 4, revenue: 6000, refunds: 1000, net: 5000 }],
          hotels: [{ id: ids.hotel, name: "Nile Garden", cityId: "cairo", active: true, bookings: 2, cancelled: 0, roomNights: 3, revenue: 3000, refunds: 0, net: 3000 }],
        },
      }),
    },
  ]);
  await page.goto("/admin");
  await page.getByRole("tab", { name: "Analytics" }).click();
  await expect(page.getByRole("cell", { name: /Pharaoh Air/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Nile Garden" })).toBeVisible();
  await expect(page.getByText("Net after refunds").locator("..")).toContainText("8,000");
  const before = api.calls.filter((c) => c.path === "/admin/analytics").length;
  await page.getByLabel("Paid from").fill("2026-12-20");
  await page.getByLabel("Paid to").fill("2026-12-10");
  await expect(page.getByText("“Paid from” must be on or before “Paid to”")).toBeVisible();
  expect(api.calls.filter((c) => c.path === "/admin/analytics" && c.query.from === "2026-12-20" && c.query.to === "2026-12-10")).toEqual([]);
  expect(before).toBeGreaterThan(0);
});

function itinerary(bookings: unknown[]) {
  return {
    id: IT, title: "Egypt trip", countries: ["EG"], startDate: "2026-12-20", endDate: "2026-12-20", dayCount: 1,
    visibility: "Private", hidden: false, author: { id: ids.user, name: "Omar Raslan" }, clonedFrom: null,
    days: [{ id: D1, dayNumber: 1, date: "2026-12-20", cityId: "cairo", cityName: "Cairo", notes: "", budgets: [], activities: [], bookings }],
    transportCosts: [],
    cityGroups: [{ cityId: "cairo", cityName: "Cairo", startDayNumber: 1, endDayNumber: 1, startDayId: D1, dayCount: 1, startDate: "2026-12-20", endDate: "2026-12-20" }],
  };
}
const linked = { id: "661000000000000000000001", type: "flight", bookingId: FB, label: "Flight CAI-LXR", reference: "TP-F1", status: "Confirmed", amount: 3000, currency: "EGP", counts: true };

test("ITN-27: link a confirmed booking to a day, then unlink it", async ({ page }) => {
  const errors = watchErrors(page);
  let current: unknown[] = [];
  const api = await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/itineraries/${IT}$`), reply: () => ({ body: itinerary(current) }) },
    { method: "GET", path: new RegExp(`^/itineraries/${IT}/budget-summary$`), reply: () => ({ body: { currency: "EGP", rateDate: "2026-12-10", byCategory: { food: 0, accommodation: 0, in_city_transport: 0, activities: 0, intercity_transport: 0 }, byDay: [{ dayId: D1, total: 0 }], total: 0 } }) },
    { method: "GET", path: new RegExp(`^/itineraries/${IT}/linkable-bookings$`), reply: () => ({ body: [{ type: "flight", bookingId: FB, label: "Flight CAI-LXR", reference: "TP-F1", status: "Confirmed", amount: 3000, currency: "EGP", counts: true }] }) },
    { method: "POST", path: new RegExp(`^/itineraries/${IT}/days/${D1}/bookings$`), reply: () => { current = [linked]; return { status: 201, body: itinerary(current) }; } },
    { method: "DELETE", path: new RegExp(`^/itineraries/${IT}/days/${D1}/bookings/${FB}$`), reply: () => { current = []; return { body: itinerary(current) }; } },
  ]);
  await page.goto(`/itineraries/${IT}`);
  await expect(page.getByRole("heading", { name: "Egypt trip" })).toBeVisible();

  await page.getByRole("button", { name: "Booking", exact: true }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByLabel("Booking")).toBeAttached(); // wait for the bookings to load
  const choose = dlg.getByText("Choose a booking", { exact: true });
  await expect(choose).toHaveCount(2); // the placeholder option and the dropdown's label
  await dlg.getByRole("button", { name: "Link booking" }).click();
  await expect(choose).toHaveCount(3); // plus the form error
  expect(api.calls.filter((c) => c.method === "POST")).toEqual([]);
  await dlg.getByLabel("Booking").selectOption(FB);
  await dlg.getByRole("button", { name: "Link booking" }).click();
  await expect(page.getByText("Flight CAI-LXR · TP-F1", { exact: true })).toBeVisible();
  expect(api.last("POST", /bookings$/)!.body).toEqual({ type: "flight", bookingId: FB });

  await page.getByRole("button", { name: "Unlink Flight CAI-LXR" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Delete|Remove/ }).click();
  await expect(page.getByText("Flight CAI-LXR · TP-F1", { exact: true })).toBeHidden();
  expect(api.last("DELETE", /bookings\//)!.path).toBe(`/itineraries/${IT}/days/${D1}/bookings/${FB}`);
  expect(errors).toEqual([]);
});

test("Recommended: flights and hotels pages show recommended cards that open the right search or hotel", async ({ page }) => {
  const errors = watchErrors(page);
  const flight = {
    id: "65f000000000000000000001", flightNumber: "PH101", airline: { name: "Pharaoh Air", code: "PH" }, durationMinutes: 65,
    departure: { airport: "CAI", cityId: "cairo", localTime: "2026-12-17T08:00:00" },
    arrival: { airport: "LXR", cityId: "luxor", localTime: "2026-12-17T09:05:00" },
    cabins: [{ class: "Business", price: 3000, seatsRemaining: 8 }, { class: "Economy", price: 1000, seatsRemaining: 20 }],
  };
  const featured = { ...hotel, photos: [], averageRating: 4.5, ratingsCount: 11, priceFrom: 900, currency: "EGP" };
  await fakeApi(page, null, [
    { method: "GET", path: /^\/flights\/upcoming$/, reply: () => ({ body: [flight] }) },
    { method: "GET", path: /^\/hotels\/featured$/, reply: () => ({ body: [featured] }) },
  ]);
  await page.goto("/flights");
  const card = page.getByRole("link", { name: /PH101/ });
  await expect(card).toHaveAttribute("href", "/flights?from=CAI&to=LXR&date=2026-12-17&adults=1");
  await expect(card).toContainText("1,000"); // cheapest cabin with seats left
  await page.goto("/hotels");
  await expect(page.getByRole("link", { name: /Demo Nile Hotel/ })).toHaveAttribute("href", `/hotels/${ids.hotel}`);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Upcoming flights" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top-rated hotels" })).toBeVisible();
  expect(errors).toEqual([]);
});
