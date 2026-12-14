import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_URL ?? "http://127.0.0.1:3101";
const chromium = { launchOptions: { executablePath: process.env.CHROMIUM_PATH } };

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    {
      name: "desktop-chromium",
      testMatch: "**/*.desktop.spec.ts",
      use: { ...devices["Desktop Chrome"], ...chromium },
    },
    {
      name: "mobile-chromium",
      testMatch: "**/*.mobile.spec.ts",
      use: { ...devices["Pixel 7"], ...chromium },
    },
    { name: "mobile-webkit", testMatch: "**/*.mobile.spec.ts", use: { ...devices["iPhone 13"] } },
    ...(process.env.TEST_FIREFOX
      ? [{ name: "desktop-firefox", testMatch: "**/*.desktop.spec.ts", use: devices["Desktop Firefox"] }]
      : []),
  ],
  webServer: process.env.E2E_URL
    ? undefined
    : {
        command: "npm run build && npm run start -- --hostname 127.0.0.1 --port 3101",
        env: { PIXELDRAG_FIXTURE_BUILD: "1" },
        url: baseURL,
        reuseExistingServer: false,
        timeout: 240_000,
      },
});
