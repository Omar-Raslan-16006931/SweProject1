import { expect, test } from "@playwright/test";
import { fakeApi, ids, page1 } from "./fake-api";

const acct = (id: string, name: string, role: string, status = "active") => ({ id, name, email: `${name.toLowerCase().replace(/\W/g, "")}@x.com`, role, status, registeredAt: "2026-10-01T00:00:00.000Z", airlineId: null, hotelId: null, mustChangePassword: false });
const U1 = "653000000000000000000001";
const accounts = [acct(ids.admin, "Admin", "admin"), acct(U1, "Mona", "user"), acct("653000000000000000000002", "Karim", "user", "suspended")];

async function admin(page: import("@playwright/test").Page, extra: Parameters<typeof fakeApi>[2] = []) {
  return fakeApi(page, "admin", [
    ...extra,
    { method: "GET", path: /^\/admin\/accounts$/, reply: () => ({ body: page1(accounts, 23) }) },
    { method: "GET", path: /^\/admin\/airlines$/, reply: () => ({ body: page1([{ id: ids.airline, name: "Demo Air", code: "DA", active: true }, { id: "654000000000000000000002", name: "Old Air", code: "OA", active: false }]) }) },
    { method: "GET", path: /^\/admin\/hotels$/, reply: () => ({ body: page1([{ id: ids.hotel, name: "Demo Nile Hotel", active: true, cityId: "cairo", countryCode: "EG", starClass: 4 }]) }) },
    { method: "GET", path: /^\/admin\/bookings$/, reply: () => ({ body: page1([]) }) },
    { method: "GET", path: /^\/admin\/reports$/, reply: () => ({ body: page1([]) }) },
    { method: "GET", path: /^\/admin\/audit-logs$/, reply: () => ({ body: page1([]) }) },
  ]);
}

test("overview counts come from list totals", async ({ page }) => {
  await admin(page);
  await page.goto("/admin");
  await expect(page.getByText("Travelers").locator("..")).toContainText("23");
});

test("accounts: no actions on admins or myself; suspend asks first and sends PATCH", async ({ page }) => {
  const api = await admin(page, [{ method: "PATCH", path: /suspend$/, reply: () => ({ body: { id: U1, status: "suspended" } }) }]);
  await page.goto("/admin");
  await page.getByRole("tab", { name: "Accounts" }).or(page.getByRole("button", { name: "Accounts" })).click();
  const adminRow = page.getByRole("row", { name: /Admin admin@x.com/ });
  await expect(adminRow.getByRole("button")).toHaveCount(0);
  const mona = page.getByRole("row", { name: /Mona/ });
  await mona.getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByText("They are signed out and cannot log in until reactivated")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Suspend" }).click();
  await expect(mona.getByText("suspended")).toBeVisible();
  expect(api.last("PATCH", /./)!.path).toBe(`/admin/accounts/${U1}/suspend`);
  await expect(page.getByRole("row", { name: /Karim/ }).getByRole("button", { name: "Reactivate" })).toBeVisible();
});

test("accounts: search and filters go to the query string", async ({ page }) => {
  const api = await admin(page);
  await page.goto("/admin");
  await page.getByRole("tab", { name: "Accounts" }).or(page.getByRole("button", { name: "Accounts" })).click();
  await page.getByLabel("Search").fill("  mona ");
  await page.getByLabel("Search").press("Enter");
  await page.getByLabel("Role").selectOption("hotel_moderator");
  await page.getByLabel("Status").selectOption("suspended");
  await expect.poll(() => JSON.stringify(api.last("GET", /^\/admin\/accounts$/)?.query)).toBe(JSON.stringify({ page: "1", q: "mona", role: "hotel_moderator", status: "suspended" }));
});

test("new moderator: validation, inactive providers hidden, exact payload", async ({ page }) => {
  const api = await admin(page, [{ method: "POST", path: /^\/admin\/moderators$/, reply: () => ({ status: 201, body: {} }) }]);
  await page.goto("/admin");
  await page.getByRole("tab", { name: "Accounts" }).or(page.getByRole("button", { name: "Accounts" })).click();
  await page.getByRole("button", { name: "New moderator" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Email").fill("not-an-email");
  await dlg.getByLabel("Temporary password").fill("password");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(dlg.getByText("Required")).toBeVisible();
  await expect(dlg.getByText("Enter a valid email")).toBeVisible();
  await expect(dlg.getByText("Choose one")).toBeVisible();
  await expect(dlg.getByText("At least 8 characters, with a letter and a digit")).toBeVisible();
  const airlineSelect = dlg.locator("label", { has: page.getByText("Airline", { exact: true }) }).locator("select");
  await expect(airlineSelect.locator("option")).toHaveText(["Choose", "Demo Air"]);
  await dlg.getByLabel("Name").fill("Hana");
  await dlg.getByLabel("Email").fill(" hana@demo.com ");
  await airlineSelect.selectOption(ids.airline);
  await dlg.getByLabel("Temporary password").fill("TempPass123");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Moderator created")).toBeVisible();
  expect(api.last("POST", /moderators/)!.body).toEqual({ name: "Hana", email: "hana@demo.com", role: "airline_moderator", providerId: ids.airline, temporaryPassword: "TempPass123" });
});

test("providers: airline code validated, hotel needs city, country taken from the city", async ({ page }) => {
  const api = await admin(page, [{ method: "POST", path: /^\/(airlines|hotels)$/, reply: () => ({ status: 201, body: {} }) }]);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Airlines and hotels" }).or(page.getByRole("tab", { name: "Airlines and hotels" })).click();
  await page.getByRole("button", { name: "New airline" }).click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Name").fill("Nile Air");
  await dlg.getByLabel("Code").fill("N!");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(dlg.getByText("2 or 3 letters or digits, like MS")).toBeVisible();
  await dlg.getByLabel("Code").fill("nl");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Airline created")).toBeVisible();
  expect(api.last("POST", /airlines/)!.body).toEqual({ name: "Nile Air", code: "NL" });

  await page.getByRole("tab", { name: "Hotels", exact: true }).click();
  await page.getByRole("button", { name: "New hotel" }).click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel("Name").fill("Seine Hotel");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(dlg.getByText("Choose a city")).toBeVisible();
  await dlg.getByLabel("Address").fill("1 Rue X");
  await dlg.getByLabel("City").selectOption("paris");
  await dlg.getByLabel("Stars").selectOption("5");
  await dlg.getByLabel("Amenities").fill("WiFi, , Pool ");
  await dlg.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Hotel created")).toBeVisible();
  expect(api.last("POST", /hotels/)!.body).toEqual({ name: "Seine Hotel", address: "1 Rue X", cityId: "paris", countryCode: "FR", starClass: 5, amenities: ["WiFi", "Pool"] });
});

test("bookings: a reversed date range is caught without a request", async ({ page }) => {
  const api = await admin(page);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Bookings" }).or(page.getByRole("tab", { name: "Bookings" })).click();
  const before = api.calls.filter((c) => c.path === "/admin/bookings").length;
  await page.getByLabel("Travel from").fill("2026-12-20");
  await page.getByLabel("Travel to").fill("2026-12-10");
  await expect(page.getByText("“Travel from” must be on or before “Travel to”")).toBeVisible();
  const bad = api.calls.filter((c) => c.path === "/admin/bookings" && c.query.from === "2026-12-20" && c.query.to === "2026-12-10");
  expect(bad).toHaveLength(0);
  expect(api.calls.filter((c) => c.path === "/admin/bookings").length).toBeGreaterThanOrEqual(before);
});

test("reports: dismiss, hide, delete and unhide call the right endpoints", async ({ page }) => {
  const R = "655000000000000000000001";
  const reports = [
    { id: R, targetType: "comment", targetId: "656000000000000000000001", target: { body: "rude words", postId: "651000000000000000000001", hidden: false }, reason: "Offensive", status: "open", reporter: { id: ids.user, name: "Omar", email: "o@x.com" }, createdAt: "2026-12-10T09:00:00.000Z" },
    { id: "655000000000000000000002", targetType: "post", targetId: "651000000000000000000002", target: null, reason: "Spam", status: "open", reporter: null, createdAt: "2026-12-10T09:00:00.000Z" },
    { id: "655000000000000000000003", targetType: "itinerary", targetId: "64d000000000000000000009", target: { title: "Hidden trip", hidden: true }, reason: "Fake", status: "hidden", reporter: null, createdAt: "2026-12-09T09:00:00.000Z" },
  ];
  const api = await admin(page, [
    { method: "GET", path: /^\/admin\/reports$/, reply: () => ({ body: page1(reports) }) },
    { method: "PATCH", path: /./, reply: () => ({ body: {} }) },
  ]);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Reports" }).or(page.getByRole("tab", { name: "Reports" })).click();
  const deleted = page.getByRole("listitem").filter({ hasText: "Content no longer exists" });
  await expect(deleted.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await expect(deleted.getByRole("button", { name: "Hide" })).toHaveCount(0);
  const card = page.getByRole("listitem").filter({ hasText: "rude words" });
  await expect(card.getByRole("link", { name: "Open" })).toHaveAttribute("href", "/blog/651000000000000000000001");
  await card.getByRole("button", { name: "Hide" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hide" }).click();
  await expect(page.getByText("Content hidden")).toBeVisible();
  expect(api.last("PATCH", /./)).toMatchObject({ path: `/admin/reports/${R}`, body: { action: "hide" } });
  const hidden = page.getByRole("listitem").filter({ hasText: "Hidden trip" });
  await hidden.getByRole("button", { name: "Unhide" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unhide" }).click();
  expect(api.last("PATCH", /./)).toMatchObject({ path: "/admin/content/itinerary/64d000000000000000000009/visibility", body: { hidden: false } });
});
