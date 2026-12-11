import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

/**
 * A real card payment end to end: search -> passengers -> hold -> accept policies -> Stripe PaymentElement
 * with Stripe's published test card -> webhook confirms -> cancel with a real Stripe refund.
 * Needs the real backend with Stripe TEST keys and `stripe listen` running. Uses X1 and F7 (PH701),
 * which no evaluation scenario depends on; run eval:reset afterwards for a pristine dataset.
 */
const ids = JSON.parse(fs.readFileSync(process.env.EVAL_IDS ?? path.join(__dirname, "../../backend/scripts/eval/out/eval-ids.json"), "utf8"));
const day = (n: number) => { const d = new Date(`${ids.D}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

test("X1 pays for PH701 with the Stripe test card, then cancels for a full refund", async ({ page }) => {
  test.setTimeout(360_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/login");
  await page.getByLabel("Email").fill("x1.eval@example.com");
  await page.getByLabel("Password").fill("Travel2026");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });

  await page.goto(`/flights?from=CAI&to=HND&date=${day(10)}&adults=1`);
  await expect(page.getByText("PH701").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: /Economy/ }).first().click();
  await page.getByRole("link", { name: "Continue" }).click();

  await page.getByLabel("Full name").fill("Ali Sherif");
  await page.getByLabel("Date of birth").fill("1998-04-12");
  await page.getByLabel("Passport number").fill("A12345678");
  await page.getByRole("button", { name: "Check price" }).click();
  await page.getByRole("button", { name: "Hold seats and pay" }).click();
  await expect(page).toHaveURL(/\/checkout\/flight\//, { timeout: 20_000 });
  const bookingId = page.url().split("/").pop()!;

  await page.getByText("I have read and accept these policies").click();
  await page.getByRole("button", { name: "Accept and continue" }).click();
  await expect(page.getByText("Accepted")).toBeVisible({ timeout: 15_000 });

  const card = page.frameLocator('iframe[title="Secure payment input frame"]').first();
  await card.getByPlaceholder("1234 1234 1234 1234").fill("4242424242424242", { timeout: 30_000 });
  await card.getByPlaceholder("MM / YY").fill("12 / 30");
  await card.getByPlaceholder("CVC").fill("123");
  const zip = card.getByPlaceholder(/ZIP|Postal/i);
  if (await zip.count()) await zip.fill("11511");
  await page.getByRole("button", { name: /^Pay / }).click();

  // Confirmed only once Stripe's payment_intent.succeeded webhook reaches the backend. Stripe test mode can
  // deliver it minutes late; the page then offers "Check again", which is what a user would press.
  const confirmed = page.getByRole("heading", { name: "Booking confirmed" });
  const again = page.getByRole("button", { name: "Check again" });
  await expect(async () => {
    if (await again.isVisible()) await again.click();
    await expect(confirmed).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 240_000, intervals: [5_000] });

  await page.goto(`/bookings/flight/${bookingId}`);
  await expect(page.getByText("Confirmed").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText(/100%|full refund/i).first()).toBeVisible({ timeout: 15_000 });
  await dlg.getByRole("button", { name: "Cancel and refund" }).click();
  await expect(page.getByText("Cancelled").first()).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});
