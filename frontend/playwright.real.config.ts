import { defineConfig } from "@playwright/test";

/**
 * Browser checks against the REAL backend with the evaluation data seeded (npm run eval:seed / eval:reset).
 * No fake API: every request goes through Next.js to NestJS and MongoDB.
 *   EVAL_IDS=../backend/scripts/eval/out/eval-ids.json npx playwright test -c playwright.real.config.ts
 */
export default defineConfig({
  testDir: "./e2e-real",
  timeout: 60_000,
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
  },
});
