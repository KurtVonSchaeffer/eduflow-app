import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // shared local DB
  timeout: 60_000,
  // CI: name each test as it finishes, so failures are visible even if the job is cancelled.
  reporter: process.env.CI ? [["list"]] : [["dot"]],
  expect: { timeout: 30_000 }, // dev server compiles routes on first hit
  use: { baseURL: "http://localhost:3100" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Dev server in CI too: against `next start`, 8 form tests failed (tracked separately) and it was no faster.
    command: process.env.CI ? "npm run start -- --port 3100" : "npm run dev -- --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: true,
  },
});
