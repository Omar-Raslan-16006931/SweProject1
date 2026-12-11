import { expect, test, type Page } from "@playwright/test";
import { fakeApi, ids, watchErrors } from "./fake-api";

const IT = "64d000000000000000000001";
const D1 = "64e000000000000000000001";
const D2 = "64e000000000000000000002";
const A1 = "64f000000000000000000001";
const B1 = "650000000000000000000001";

function itinerary(over: Record<string, unknown> = {}) {
  return {
    id: IT, title: "Egypt and UAE", countries: ["EG", "AE"], startDate: "2026-12-20", endDate: "2026-12-21", dayCount: 2,
    visibility: "Private", hidden: false, author: { id: ids.user, name: "Omar Raslan" }, clonedFrom: null,
    days: [
      { id: D1, dayNumber: 1, date: "2026-12-20", cityId: "cairo", cityName: "Cairo", notes: "Arrive", budgets: [{ id: B1, category: "food", amount: 40, currency: "USD", description: "Dinner" }],
        activities: [{ id: A1, name: "Pyramids", description: "", time: "09:30", cost: 25, currency: "USD", images: [] }] },
      { id: D2, dayNumber: 2, date: "2026-12-21", cityId: "dubai", cityName: "Dubai", notes: "", budgets: [], activities: [] },
    ],
    transportCosts: [],
    cityGroups: [
      { cityId: "cairo", cityName: "Cairo", startDayNumber: 1, endDayNumber: 1, startDayId: D1, dayCount: 1, startDate: "2026-12-20", endDate: "2026-12-20" },
      { cityId: "dubai", cityName: "Dubai", startDayNumber: 2, endDayNumber: 2, startDayId: D2, dayCount: 1, startDate: "2026-12-21", endDate: "2026-12-21" },
    ],
    ...over,
  };
}
const summary = { currency: "USD", rateDate: "2026-12-10", byCategory: { food: 40, accommodation: 0, in_city_transport: 0, activities: 25, intercity_transport: 0 }, byDay: [{ dayId: D1, total: 65 }, { dayId: D2, total: 0 }], total: 65 };

async function open(page: Page, extra: Parameters<typeof fakeApi>[2] = []) {
  const api = await fakeApi(page, "user", [
    ...extra,
    { method: "GET", path: new RegExp(`^/itineraries/${IT}$`), reply: () => ({ body: itinerary() }) },
    { method: "GET", path: new RegExp(`^/itineraries/${IT}/budget-summary$`), reply: () => ({ body: summary }) },
    { method: "POST", path: /./, reply: () => ({ body: itinerary() }) },
    { method: "PATCH", path: /./, reply: () => ({ body: itinerary() }) },
    { method: "DELETE", path: /./, reply: () => ({ body: itinerary() }) },
  ]);
  await page.goto(`/itineraries/${IT}`);
  await expect(page.getByRole("heading", { name: "Egypt and UAE" })).toBeVisible();
  return api;
}

test("shows days, activities, budget lines, totals and booking links", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await expect(page.getByText("Day 1 · Cairo")).toBeVisible();
  await expect(page.getByText("Pyramids")).toBeVisible();
  await expect(page.getByText("Food · Dinner")).toBeVisible();
  await expect(page.getByText("$65.00").first()).toBeVisible();
  const book = page.locator("aside");
  await expect(book.getByRole("link", { name: "Hotels" }).first()).toHaveAttribute("href", "/hotels?cityId=cairo&checkIn=2026-12-20&checkOut=2026-12-21&guests=2&rooms=1");
  await expect(book.getByRole("link", { name: "Flights from Cairo" })).toHaveAttribute("href", /from=CAI&to=DXB&date=2026-12-21/);
  expect(errors).toEqual([]);
});

test("activity: name required, bad cost blocked, nothing sent", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Activity", exact: true }).first().click();
  await page.getByRole("button", { name: "Add activity" }).click();
  await expect(page.getByText("Give the activity a name")).toBeVisible();
  await page.getByLabel("Name").fill("Museum");
  for (const bad of ["abc", "-5", "1.234", "1e3"]) {
    await page.getByLabel("Cost").fill(bad);
    await page.getByRole("button", { name: "Add activity" }).click();
    await expect(page.getByText("A number, 0 or more, with up to 2 decimals")).toBeVisible();
  }
  expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(0);
});

test("activity: optional time and cost are left out when empty", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Activity", exact: true }).first().click();
  await page.getByLabel("Name").fill("  Khan el-Khalili  ");
  await page.getByRole("button", { name: "Add activity" }).click();
  await expect(page.getByText("Activity added")).toBeVisible();
  const call = api.last("POST", /\/activities$/)!;
  expect(call.path).toBe(`/itineraries/${IT}/days/${D1}/activities`);
  expect(call.body).toEqual({ name: "Khan el-Khalili", description: "" });
});

test("activity: suggestions from the day's city fill the name", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Activity", exact: true }).first().click();
  await page.getByRole("button", { name: "Giza Pyramids" }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Giza Pyramids");
  expect(api.calls.find((c) => c.path === "/attractions")?.query).toEqual({ cityId: "cairo" });
});

test("activity: editing can clear time and cost (sent as null)", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Edit Pyramids" }).click();
  await page.getByLabel("Time").fill("");
  await page.getByLabel("Cost").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Activity saved")).toBeVisible();
  const call = api.last("PATCH", /^\/activities\//)!;
  expect(call.path).toBe(`/activities/${A1}`);
  expect(call.body).toEqual({ name: "Pyramids", description: "", time: null, cost: null });
});

test("backend field errors show next to the field", async ({ page }) => {
  await open(page, [{ method: "POST", path: /\/budgets$/, reply: () => ({ status: 400, body: { message: "Validation failed", errors: [{ field: "currency", messages: ["Unsupported currency"] }, { field: "amount", messages: ["amount must not be greater than 1000000000"] }] } }) }]);
  await page.getByRole("button", { name: "Budget", exact: true }).first().click();
  await page.getByLabel("Amount").fill("99999999999");
  await page.getByRole("button", { name: "Add budget" }).click();
  await expect(page.getByText("amount must not be greater than 1000000000")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Validation failed")).toBeVisible();
});

test("budget sends category, amount, currency and note", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Budget", exact: true }).nth(1).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Category").selectOption("in_city_transport");
  await dlg.getByLabel("Amount").fill("12.5");
  await dlg.getByLabel("Currency").selectOption("EGP");
  await dlg.getByLabel("Note").fill("Metro");
  await page.getByRole("button", { name: "Add budget" }).click();
  await expect(page.getByText("Budget added")).toBeVisible();
  const call = api.last("POST", /\/budgets$/)!;
  expect(call.path).toBe(`/itineraries/${IT}/days/${D2}/budgets`);
  expect(call.body).toEqual({ category: "in_city_transport", amount: 12.5, currency: "EGP", description: "Metro" });
});

test("transport between the same city is blocked before sending", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Mode").fill("Train");
  await dlg.getByLabel("From").selectOption("cairo");
  await dlg.getByLabel("To").selectOption("cairo");
  await dlg.getByLabel("Amount").fill("30");
  await dlg.getByRole("button", { name: "Add transport" }).click();
  await expect(dlg.getByText("Must be a different city")).toBeVisible();
  await dlg.getByLabel("To").selectOption("dubai");
  await dlg.getByRole("button", { name: "Add transport" }).click();
  await expect(page.getByText("Transport added")).toBeVisible();
  expect(api.last("POST", /transport-costs$/)!.body).toEqual({ mode: "Train", fromCityId: "cairo", toCityId: "dubai", amount: 30, currency: "USD", dayId: D1 });
});

test("reorder: first day cannot move up, last cannot move down, moves send the new position", async ({ page }) => {
  const api = await open(page);
  await expect(page.getByRole("button", { name: "Move day 1 up" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Move day 2 down" })).toBeDisabled();
  await page.getByRole("button", { name: "Move day 1 down" }).click();
  await expect(page.getByText("Day moved to position 2")).toBeVisible();
  expect(api.last("PATCH", /reorder$/)!.body).toEqual({ dayId: D1, position: 2 });
});

test("add day at a position, city required", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Add day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add day" }).click();
  await expect(page.getByRole("dialog").locator(".text-danger", { hasText: "Choose a city" })).toBeVisible();
  await page.getByLabel("City").selectOption("paris");
  await page.getByLabel("Position").selectOption("1");
  await page.getByRole("dialog").getByRole("button", { name: "Add day" }).click();
  await expect(page.getByText("Day added")).toBeVisible();
  expect(api.last("POST", /\/days$/)!.body).toEqual({ cityId: "paris", notes: "", position: 1 });
});

test("adding at the end sends no position", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Add day" }).click();
  await page.getByLabel("City").selectOption("paris");
  await page.getByRole("dialog").getByRole("button", { name: "Add day" }).click();
  await expect(page.getByText("Day added")).toBeVisible();
  expect(api.last("POST", /\/days$/)!.body).toEqual({ cityId: "paris", notes: "" });
});

test("deleting a day asks first and calls the right endpoint", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Delete day 2" }).click();
  await expect(page.getByText("Later days move up one date")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Day 2 deleted")).toBeVisible();
  expect(api.last("DELETE", /./)!.path).toBe(`/itineraries/${IT}/days/${D2}`);
});

test("edit trip: needs a title and a country", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Title").fill("   ");
  await page.getByRole("button", { name: "Remove Egypt" }).click();
  await page.getByRole("button", { name: "Remove United Arab Emirates" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Give your trip a title")).toBeVisible();
  await expect(page.getByText("Pick at least one country")).toBeVisible();
  expect(api.calls.filter((c) => c.method === "PATCH")).toHaveLength(0);
});

test("visibility toggle sends Public", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Private" }).click();
  await expect(page.getByText("Itinerary is now public")).toBeVisible();
  expect(api.last("PATCH", new RegExp(`^/itineraries/${IT}$`))!.body).toEqual({ visibility: "Public" });
});

test("photo upload rejects non images and big files before sending", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Add photos to Pyramids" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByText("notes.txt: only JPG or PNG up to 5 MB")).toBeVisible();
  await page.getByRole("button", { name: "Add photos to Pyramids" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "huge.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(page.getByText("huge.png: only JPG or PNG up to 5 MB")).toBeVisible();
  expect(api.calls.filter((c) => c.path.includes("/images"))).toHaveLength(0);
});

test("empty itinerary shows the first-day call to action", async ({ page }) => {
  await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/itineraries/${IT}$`), reply: () => ({ body: itinerary({ days: [], dayCount: 0, endDate: null, cityGroups: [] }) }) },
    { method: "GET", path: /budget-summary$/, reply: () => ({ body: { ...summary, byDay: [], total: 0, byCategory: {} } }) },
  ]);
  await page.goto(`/itineraries/${IT}`);
  await expect(page.getByText("No days yet")).toBeVisible();
  await expect(page.getByText("Intercity transport")).toHaveCount(0);
});

test("not found and server errors show an error with retry", async ({ page }) => {
  let n = 0;
  await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/itineraries/${IT}$`), reply: () => (n++ === 0 ? { status: 500, body: { message: "Internal server error" } } : { body: itinerary() }) },
    { method: "GET", path: /budget-summary$/, reply: () => ({ body: summary }) },
  ]);
  await page.goto(`/itineraries/${IT}`);
  await expect(page.getByText("Internal server error")).toBeVisible();
  await page.getByRole("button", { name: /Try again|Retry/ }).click();
  await expect(page.getByRole("heading", { name: "Egypt and UAE" })).toBeVisible();
});

test("PDF export: print layout shows the trip and hides navigation and edit controls", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header").first()).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit day 1" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Add day" })).toBeHidden();
  await expect(page.getByRole("button", { name: "PDF" })).toBeHidden();
  await expect(page.getByText("Pyramids")).toBeVisible();
  await expect(page.getByText("Total budget")).toBeVisible();
  const pdf = await page.pdf({ format: "A4" });
  expect(pdf.byteLength).toBeGreaterThan(10_000);
  await page.screenshot({ path: "test-results/itinerary-print.png", fullPage: true });
});
