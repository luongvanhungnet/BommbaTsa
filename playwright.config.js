import { defineConfig, devices } from "@playwright/test";
const remote = process.env.BOOM_TEST_URL;
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  timeout: 30000,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["json", { outputFile: "test-reports/browser-results.json" }],
  ],
  use: {
    baseURL: remote || "http://127.0.0.1:4178",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: remote
    ? undefined
    : {
        command: "npm run build && node scripts/start-test-worker.mjs",
        url: "http://127.0.0.1:4178",
        reuseExistingServer: false,
        timeout: 60000,
      },
});
