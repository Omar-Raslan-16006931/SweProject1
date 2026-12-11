import { expect, test } from "@playwright/test";
import { fakeApi, ids, page1 } from "./fake-api";

const F = "657000000000000000000001";
const end = (airport: string, name: string, cityId: string, cc: string, tz: string, local: string) => ({ airport, name, cityId, countryCode: cc, timeZone: tz, localTime: local, utc: "2026-12-20T06:00:00.000Z" });
const flight = (over: Record<string, unknown> = {}) => ({
  id: F, flightNumber: "QA101", status: "Scheduled", airline: { id: ids.airline, name: "Demo Air", code: "DA", logoUrl: null },
  departure: end("CAI", "Cairo International", "cairo", "EG", "Africa/Cairo", "2026-12-20T08:00"),
  arrival: end("DXB", "Dubai International", "dubai", "AE", "Asia/Dubai", "2026-12-20T12:30"),
  durationMinutes: 210,
  cabins: [{ id: "658000000000000000000001", class: "Economy", price: 220, seats: 150, seatsRemaining: 148, freeBags: 1, maxBagWeightKg: 23 }],
  baggagePolicy: { extraBagPrice: 40, maxExtraBags: 2 }, cancellationPolicy: [], bookable: true, ...over,
});
const bookings = (total: number) => ({ flight: { id: F, flightNumber: "QA101", status: "Scheduled" }, seatsRemaining: [{ class: "Economy", seats: 150, booked: 2, held: 0, remaining: 148 }], items: total ? [{ bookingId: "659000000000000000000001", reference: "TP-ABC123", status: "Confirmed", cabin: "Economy", seats: 2, passengers: [{ fullName: "Omar Raslan", type: "adult" }, { fullName: "Mona Raslan", type: "child" }] }] : [], page: 1, pageSize: 10, total, totalPages: 1 });

test("create flight: validation before sending, one class per cabin, exact payload", async ({ page }) => {
  const api = await fakeApi(page, "airline_moderator", [
    { method: "GET", path: /^\/flights\/mine$/, reply: () => ({ body: page1([]) }) },
    { method: "POST", path: /^\/flights$/, reply: () => ({ status: 201, body: { id: F } }) },
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight() }) },
    { method: "GET", path: /\/bookings$/, reply: () => ({ body: bookings(0) }) },
  ]);
  await page.goto("/moderator/airline");
  await expect(page.getByText("No flights yet")).toBeVisible();
  await page.getByRole("button", { name: "New flight" }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Flight number").fill("Q");
  await dlg.getByRole("button", { name: "Create flight" }).click();
  await expect(dlg.getByText("2 to 8 letters or digits, like MS101")).toBeVisible();
  await expect(dlg.getByText("Choose an airport")).toHaveCount(2);
  await expect(dlg.getByText("Whole number, at least 1")).toBeVisible();
  await expect(dlg.getByText("More than 0")).toBeVisible();
  expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(0);

  await dlg.getByLabel("Flight number").fill("qa101");
  await dlg.getByRole("combobox", { name: "From" }).selectOption("CAI");
  await expect(dlg.getByRole("combobox", { name: "To" }).locator("option[value=CAI]")).toHaveCount(0);
  await dlg.getByRole("combobox", { name: "To" }).selectOption("DXB");
  await dlg.getByLabel("Departs (local time at departure airport)").fill("2026-12-20T08:00");
  await dlg.getByLabel("Arrives (local time at arrival airport)").fill("2026-12-20T12:30");
  await dlg.getByLabel("Seats").fill("150");
  await dlg.getByLabel("Price (USD)").fill("220");
  await dlg.getByRole("button", { name: "Add cabin" }).click();
  const classes = dlg.getByRole("combobox", { name: "Cabin", exact: true });
  await expect(classes.nth(1)).toHaveValue("Premium Economy");
  await expect(classes.nth(1).locator("option[value=Economy]")).toHaveCount(0);
  await dlg.getByRole("button", { name: "Remove cabin" }).nth(1).click();
  await dlg.getByRole("button", { name: "Create flight" }).click();
  await expect(page).toHaveURL(new RegExp(`/moderator/airline/flights/${F}$`));
  expect(api.last("POST", /^\/flights$/)!.body).toEqual({
    flightNumber: "QA101", departureAirport: "CAI", arrivalAirport: "DXB", departureLocal: "2026-12-20T08:00", arrivalLocal: "2026-12-20T12:30",
    cabins: [{ class: "Economy", seats: 150, price: 220, freeBags: 1, maxBagWeightKg: 23 }],
  });
});

test("flight page: bookings, CSV link, cabin edit sends no class, cancel asks first", async ({ page }) => {
  const api = await fakeApi(page, "airline_moderator", [
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight() }) },
    { method: "GET", path: /\/bookings$/, reply: () => ({ body: bookings(1) }) },
    { method: "PATCH", path: /cabins/, reply: () => ({ body: {} }) },
    { method: "POST", path: /\/cancel$/, reply: () => ({ body: {} }) },
  ]);
  await page.goto(`/moderator/airline/flights/${F}`);
  await expect(page.getByText("Omar Raslan (adult), Mona Raslan (child)")).toBeVisible();
  await expect(page.getByRole("link", { name: /Passenger list/ })).toHaveAttribute("href", `/api/flights/${F}/passengers/export`);
  await page.getByRole("button", { name: "Edit Economy" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Cabin", exact: true })).toBeDisabled();
  await page.getByRole("dialog").getByLabel("Seats").fill("0");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog").getByText("Whole number, at least 1")).toBeVisible();
  await page.getByRole("dialog").getByLabel("Seats").fill("160");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cabin updated")).toBeVisible();
  expect(api.last("PATCH", /cabins/)!.body).toEqual({ seats: 160, price: 220, freeBags: 1, maxBagWeightKg: 23 });

  await page.getByRole("button", { name: "Edit flight" }).click();
  await expect(page.getByRole("dialog").getByText("only its times can change")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "From" })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Cancel flight" }).click();
  await expect(page.getByText("Every confirmed passenger gets a full refund")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel flight" }).click();
  expect(api.last("POST", /cancel$/)!.path).toBe(`/flights/${F}/cancel`);
});

test("edit flight without bookings sends only what changed", async ({ page }) => {
  const api = await fakeApi(page, "airline_moderator", [
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight() }) },
    { method: "GET", path: /\/bookings$/, reply: () => ({ body: bookings(0) }) },
    { method: "PATCH", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: {} }) },
  ]);
  await page.goto(`/moderator/airline/flights/${F}`);
  await page.getByRole("button", { name: "Edit flight" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("combobox", { name: "To" }).selectOption("CDG");
  await dlg.getByLabel("Departs (local time)").fill("2026-12-20T09:15");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Flight updated")).toBeVisible();
  expect(api.last("PATCH", /./)!.body).toEqual({ departureLocal: "2026-12-20T09:15", arrivalAirport: "CDG" });
});

test("cancelled flights are read only", async ({ page }) => {
  await fakeApi(page, "airline_moderator", [
    { method: "GET", path: new RegExp(`^/flights/${F}$`), reply: () => ({ body: flight({ status: "Cancelled" }) }) },
    { method: "GET", path: /\/bookings$/, reply: () => ({ body: bookings(0) }) },
  ]);
  await page.goto(`/moderator/airline/flights/${F}`);
  await expect(page.getByText("Cancelled").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel flight" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Economy" })).toHaveCount(0);
});

test("airline policies: tier and baggage rules checked before sending", async ({ page }) => {
  const airline = { id: ids.airline, name: "Demo Air", code: "DA", logoUrl: null, active: true, baggagePolicy: { extraBagPrice: 40, maxExtraBags: 2 }, cancellationTiers: [{ daysBefore: 7, refundPercent: 100 }] };
  const api = await fakeApi(page, "airline_moderator", [
    { method: "GET", path: /^\/flights\/mine$/, reply: () => ({ body: page1([]) }) },
    { method: "GET", path: new RegExp(`^/airlines/${ids.airline}$`), reply: () => ({ body: airline }) },
    { method: "PUT", path: /./, reply: (r) => ({ body: { ...airline, ...(r.postDataJSON() as object) } }) },
  ]);
  await page.goto("/moderator/airline");
  await page.getByRole("tab", { name: "Airline and policies" }).click();
  await page.getByRole("button", { name: "Add tier" }).click();
  await page.getByLabel("Days before departure").nth(1).fill("7");
  await page.getByLabel("Refund percent").nth(1).fill("50");
  const tiers = page.locator("section", { hasText: "Cancellation refunds" });
  await tiers.getByRole("button", { name: "Save" }).click();
  await expect(tiers.getByText("Each tier needs a different number of days")).toBeVisible();
  await page.getByLabel("Days before departure").nth(1).fill("2");
  await page.getByLabel("Refund percent").nth(1).fill("150");
  await tiers.getByRole("button", { name: "Save" }).click();
  await expect(tiers.getByText("Refund must be between 0 and 100%")).toBeVisible();
  await page.getByLabel("Refund percent").nth(1).fill("50");
  await tiers.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cancellation policy saved")).toBeVisible();
  expect(api.last("PUT", /cancellation-policy$/)!.body).toEqual({ tiers: [{ daysBefore: 7, refundPercent: 100 }, { daysBefore: 2, refundPercent: 50 }] });

  const bag = page.locator("section", { hasText: "Extra baggage" });
  await bag.getByLabel("Price per extra bag (USD)").fill("0");
  await bag.getByRole("button", { name: "Save" }).click();
  await expect(bag.getByText(/must be more than 0/)).toBeVisible();
  await bag.getByLabel("Price per extra bag (USD)").fill("35.5");
  await bag.getByLabel("Max extra bags per passenger").fill("11");
  await bag.getByRole("button", { name: "Save" }).click();
  await expect(bag.getByText("Max extra bags must be a whole number from 0 to 10")).toBeVisible();
  expect(api.calls.filter((c) => c.path.endsWith("baggage-policy"))).toHaveLength(0);
});

const hotel = { id: ids.hotel, name: "Demo Nile Hotel", address: "1 Corniche", cityId: "cairo", countryCode: "EG", description: "", photos: [], starClass: 4, amenities: ["WiFi"], checkInTime: "14:00", checkOutTime: "12:00", cancellationPolicy: [], active: true, averageRating: null, ratingsCount: 0 };
const room = { id: "65a000000000000000000001", hotelId: ids.hotel, number: "102", type: "Double", beds: 1, maxOccupancy: 2, pricePerNight: 90, active: true, availability: [{ id: "65b000000000000000000001", from: "2026-12-01", to: "2026-12-31" }], blocks: [] };

test("hotel: reservations filters, rooms, availability and blocks", async ({ page }) => {
  const api = await fakeApi(page, "hotel_moderator", [
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}$`), reply: () => ({ body: hotel }) },
    { method: "GET", path: /\/reservations$/, reply: () => ({ body: page1([{ id: "65c000000000000000000001", reference: "TP-H1", guest: "Mona", guestEmail: null, checkIn: "2026-12-20", checkOut: "2026-12-23", rooms: ["102"], guests: { adults: 2, children: 1 }, status: "Confirmed", total: 270 }]) }) },
    { method: "GET", path: /\/rooms$/, reply: () => ({ body: page1([room]) }) },
    { method: "POST", path: /\/rooms$/, reply: () => ({ status: 201, body: room }) },
    { method: "PATCH", path: /availability$/, reply: () => ({ body: { ...room, blocks: [{ id: "65d000000000000000000001", from: "2026-12-24", to: "2026-12-25", reason: "Paint" }] } }) },
  ]);
  await page.goto("/moderator/hotel");
  await expect(page.getByRole("heading", { name: "Demo Nile Hotel" })).toBeVisible();
  await expect(page.getByText("Account deactivated · TP-H1")).toBeVisible();
  await page.getByLabel("Status").selectOption("Cancelled");
  await expect.poll(() => api.last("GET", /reservations$/)?.query.status).toBe("Cancelled");

  await page.getByRole("tab", { name: "Rooms" }).click();
  await page.getByRole("button", { name: "New room" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Room number").fill("");
  await dlg.getByLabel("Max guests").fill("0");
  await dlg.getByRole("button", { name: "Create room" }).click();
  await expect(dlg.getByText("Required")).toBeVisible();
  await expect(dlg.getByText("At least 1")).toBeVisible();
  await expect(dlg.getByText("More than 0")).toBeVisible();
  await dlg.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: /Double #102/ }).click();
  await expect(page.getByRole("button", { name: "Add" })).toBeDisabled();
  await page.getByLabel("First blocked night").fill("2026-12-24");
  await page.getByLabel("Last blocked night").fill("2026-12-25");
  await page.getByLabel("Reason").fill("Paint");
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await expect(page.getByText("Nights blocked")).toBeVisible();
  expect(api.last("PATCH", /availability$/)!.body).toEqual({ action: "block", from: "2026-12-24", to: "2026-12-25", reason: "Paint" });
  await expect(page.getByText(/Paint/)).toBeVisible();
});

test("hotel policies: duplicate days blocked, photo type checked", async ({ page }) => {
  const api = await fakeApi(page, "hotel_moderator", [
    { method: "GET", path: new RegExp(`^/hotels/${ids.hotel}$`), reply: () => ({ body: hotel }) },
    { method: "GET", path: /\/reservations$/, reply: () => ({ body: page1([]) }) },
  ]);
  await page.goto("/moderator/hotel");
  await page.getByRole("tab", { name: "Policies" }).click();
  await page.getByRole("button", { name: "Add tier" }).click();
  await page.getByRole("button", { name: "Add tier" }).click();
  for (const i of [0, 1]) {
    await page.getByLabel("Days before check-in").nth(i).fill("3");
    await page.getByLabel("Refund percent").nth(i).fill("50");
  }
  await page.getByRole("button", { name: "Save policies" }).click();
  await expect(page.getByText("Each tier needs a different number of days")).toBeVisible();
  await page.getByRole("tab", { name: "Details" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(page.getByText("x.gif: only JPG or PNG up to 5 MB")).toBeVisible();
  expect(api.calls.filter((c) => ["PUT", "POST"].includes(c.method))).toHaveLength(0);
});

test("moderator not linked to a provider sees a clear message", async ({ page }) => {
  await fakeApi(page, "hotel_moderator", [], { hotelId: null });
  await page.goto("/moderator/hotel");
  await expect(page.getByText("Your account is not linked to a hotel yet")).toBeVisible();
});
