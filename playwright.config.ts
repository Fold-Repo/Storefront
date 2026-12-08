import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against a running local stack (npm run test:e2e).
 *
 * They need, already running:
 *  - the backend with STOREFRONT_DEV_PAYMENTS=true (npm run dev:local in
 *    backend/moss), so card checkout goes to the stand-in payment page
 *    instead of Stripe, and the seeded "acme" store (npm run db:seed:dev);
 *  - this app on next dev, pointed at that backend.
 *
 * E2E_STORE_URL and E2E_API_URL override the defaults below. Uses the
 * installed Google Chrome, so no Playwright browser download is needed.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_STORE_URL || "http://acme.localhost:3101",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
