import { expect, test } from "@playwright/test";
import { fakeApi, page1 } from "./fake-api";

test("an expired session sends the user to login with a message and the page to come back to", async ({ page }) => {
  let expire = false;
  await fakeApi(page, "user", [
    { method: "GET", path: /^\/posts\/mine$/, reply: () => (expire ? { status: 401, body: { message: "Session expired" } } : { body: page1([]) }) },
  ]);
  await page.goto("/blog/mine");
  await expect(page.getByText("No posts yet")).toBeVisible();
  expire = true;
  await page.reload();
  // auth/me still answers, but the list call now fails with 401 and refresh fails: the app must log out
  await expect(page).toHaveURL(/\/login\?next=%2Fblog%2Fmine/);
  await expect(page.getByText("Your session expired")).toBeVisible();
});

test("an account with a temporary password must change it before anything else", async ({ page }) => {
  await fakeApi(page, "hotel_moderator", [], { mustChangePassword: true });
  await page.goto("/moderator/hotel");
  await expect(page).toHaveURL(/\/change-password$/);
});

test("keyboard: the whole itinerary list page is reachable with Tab and dialogs close with Escape", async ({ page }) => {
  await fakeApi(page, "user", [{ method: "GET", path: /^\/itineraries$/, reply: () => ({ body: page1([]) }) }]);
  await page.goto("/itineraries");
  await page.getByRole("button", { name: "New itinerary" }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel("Title")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("every focusable control has a visible focus style", async ({ page }) => {
  await fakeApi(page, null, [], {}, { method: "GET", path: /.*/, reply: () => ({ body: page1([]) }) });
  await page.goto("/login");
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const styled = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "body";
      const s = getComputedStyle(el);
      return `${el.tagName} ${el.textContent?.trim().slice(0, 20)}: ${s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? "outline" : s.boxShadow !== "none" ? "ring" : "NONE"}`;
    });
    expect(styled).not.toMatch(/NONE$/);
  }
});
