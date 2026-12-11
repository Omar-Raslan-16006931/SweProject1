import { defineConfig } from "@playwright/test";

/**
 * Browser tests for the frontend. They run against `next start` and answer /api calls with a
 * fake that returns the backend's real response shapes and error format (see e2e/fake-api.ts).
 * Every request the UI sends is recorded so tests can assert the exact payload.
 * Backend behaviour itself is covered by backend/test/e2e and backend/test/qa against a real MongoDB.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
  },
});
