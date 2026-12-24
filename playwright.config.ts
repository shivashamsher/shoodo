import { defineConfig, devices } from "@playwright/test";
// `npm run test:e2e` starts everything and sets E2E_URL. Without it, tests use a running dev server.
// Uses the installed Chrome, so no browser is downloaded.
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: 4, timeout: 60_000, expect: { timeout: 10_000 }, reporter: "list",
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", channel: "chrome", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1280, height: 800 } }, grepInvert: /@mobile/ }, { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" }, grep: /@mobile/ }],
});
