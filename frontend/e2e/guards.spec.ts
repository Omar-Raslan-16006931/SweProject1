import { expect, test } from "@playwright/test";
import { fakeApi, page1, watchErrors, type Role } from "./fake-api";

const empty = { method: "GET", path: /.*/, reply: () => ({ body: page1([]) }) };
const api = (page: Parameters<typeof fakeApi>[0], role: Role | null) => fakeApi(page, role, [], {}, empty);

test.describe("route protection", () => {
  const protectedPages = ["/admin", "/moderator/airline", "/moderator/hotel", "/itineraries", "/itineraries/64d000000000000000000001", "/blog/new", "/blog/mine", "/bookings", "/profile", "/notifications"];
  for (const path of protectedPages) {
    test(`guest is sent to login from ${path} and keeps the target`, async ({ page }) => {
      await fakeApi(page, null);
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    });
  }

  const wrongRole: [Role, string, string][] = [
    ["user", "/admin", "/"],
    ["user", "/moderator/airline", "/"],
    ["user", "/moderator/hotel", "/"],
    ["admin", "/bookings", "/admin"],
    ["admin", "/itineraries", "/admin"],
    ["admin", "/blog/new", "/admin"],
    ["airline_moderator", "/moderator/hotel", "/moderator/airline"],
    ["airline_moderator", "/admin", "/moderator/airline"],
    ["hotel_moderator", "/moderator/airline", "/moderator/hotel"],
    ["hotel_moderator", "/itineraries", "/moderator/hotel"],
  ];
  for (const [role, path, home] of wrongRole) {
    test(`${role} opening ${path} goes to ${home}`, async ({ page }) => {
      await api(page, role);
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${home.replace(/\//g, "\\/")}$`));
    });
  }
});

test.describe("navbar per role", () => {
  const expected: Record<string, string[]> = {
    guest: ["Flights", "Hotels", "Itineraries", "Blog"],
    user: ["Flights", "Hotels", "Itineraries", "Blog"],
    admin: ["Admin", "Itineraries", "Blog"],
    airline_moderator: ["Dashboard", "Flights", "Blog"],
    hotel_moderator: ["Dashboard", "Hotels", "Blog"],
  };
  for (const [role, links] of Object.entries(expected)) {
    test(`${role} sees ${links.join(", ")}`, async ({ page }) => {
      const errors = watchErrors(page);
      await api(page, role === "guest" ? null : (role as Role));
      await page.goto("/blog");
      const nav = page.locator("header nav").first();
      await expect(nav.getByRole("link")).toHaveText(links);
      if (role === "guest") await expect(nav.getByRole("link", { name: "Itineraries" })).toHaveAttribute("href", "/itineraries/explore");
      expect(errors).toEqual([]);
    });
  }

  test("only travelers get My bookings in the account menu", async ({ page }) => {
    await api(page, "admin");
    await page.goto("/blog");
    await page.getByRole("button", { name: /Admin/ }).click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "My bookings" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "My bookings" })).toHaveCount(0);
  });
});
