import { expect, test, type Page } from "@playwright/test";
import fs from "fs";
import path from "path";

const ids = JSON.parse(fs.readFileSync(process.env.EVAL_IDS ?? path.join(__dirname, "../../backend/scripts/eval/out/eval-ids.json"), "utf8"));
const D: string = ids.D;
const day = (n: number) => { const d = new Date(`${D}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}
function noErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

test("guest: flight search CAI -> LXR finds PH101 in EGP; CAI -> JFK is empty", async ({ page }) => {
  const errors = noErrors(page);
  await page.goto(`/flights?from=CAI&to=LXR&date=${day(5)}&adults=1`);
  await expect(page.getByText("PH101").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/EGP|E£/).first()).toBeVisible();
  await page.goto(`/flights?from=CAI&to=JFK&date=${day(5)}&adults=1`);
  await expect(page.getByText("No flights found")).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("guest: hotel search in Cairo lists Nile Garden; the hotel page shows reviews", async ({ page }) => {
  const errors = noErrors(page);
  await page.goto(`/hotels?cityId=cairo&checkIn=${day(10)}&checkOut=${day(12)}&guests=2&rooms=1`);
  await expect(page.getByText(/Nile Garden/).first()).toBeVisible({ timeout: 20_000 });
  await page.goto(`/hotels/${ids.hotels.H1}/reviews`);
  await expect(page.getByText(/rating/i).first()).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("guest: blog lists Luxor posts and public pages render from the server (ISR)", async ({ page, request }) => {
  const errors = noErrors(page);
  await page.goto("/blog?tag=luxor");
  await expect(page.getByText(/Luxor/).first()).toBeVisible({ timeout: 20_000 });
  // server-rendered HTML already holds the content (no client fetch needed)
  const html = await (await request.get(`/itineraries/public/${ids.itineraries.I2}`)).text();
  expect(html).toContain("Nile");
  const post = await (await request.get(`/blog/${ids.posts.P2}`)).text();
  expect(post.length).toBeGreaterThan(1000);
  expect(errors).toEqual([]);
});

test("U1: bookings, itinerary, favourites and notifications load from the real API", async ({ page }) => {
  const errors = noErrors(page);
  await login(page, "u1.eval@example.com", "Travel2026");
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByText(/Confirmed/).first()).toBeVisible({ timeout: 20_000 });
  await page.goto(`/itineraries/${ids.itineraries.I1}`);
  await expect(page.getByText(/Day 1/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Booking", exact: true }).first()).toBeVisible();
  await page.goto("/favourites");
  await expect(page.getByText(/Nothing saved yet|saved/).first()).toBeVisible({ timeout: 20_000 });
  await page.goto("/notifications");
  await expect(page.getByText(/schedule|refund|confirmed/i).first()).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("U3 (suspended) cannot log in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("u3.eval@example.com");
  await page.getByLabel("Password").fill("Travel2026");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText(/suspend|deactivat|not allowed|invalid/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/login/);
});

test("admin: overview and analytics show the seeded bookings", async ({ page }) => {
  const errors = noErrors(page);
  await login(page, process.env.ADMIN_EMAIL ?? "admin@travel.local", process.env.ADMIN_PASSWORD ?? "Admin12345");
  await expect(page).toHaveURL(/\/admin/);
  await page.getByRole("tab", { name: "Analytics" }).click();
  await expect(page.getByRole("cell", { name: /Pharaoh Air/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("cell", { name: /Nile Garden/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("M1 airline moderator sees PH101; M3 hotel moderator sees reviews", async ({ browser }) => {
  const a = await browser.newPage();
  const errA = noErrors(a);
  await login(a, "m1.eval@example.com", "Moderator2026");
  await expect(a).toHaveURL(/\/moderator\/airline/);
  await expect(a.getByText("PH101").first()).toBeVisible({ timeout: 20_000 });
  const h = await browser.newPage();
  const errH = noErrors(h);
  await login(h, "m3.eval@example.com", "Moderator2026");
  await expect(h).toHaveURL(/\/moderator\/hotel/);
  await h.getByRole("tab", { name: "Reviews" }).click();
  await expect(h.getByRole("button", { name: "Reply", exact: true }).first()).toBeVisible({ timeout: 20_000 });
  expect([...errA, ...errH]).toEqual([]);
});
