import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.CATALOG_URL ?? "http://127.0.0.1:3100";
const chromium = { launchOptions: { executablePath: process.env.CHROMIUM_PATH } };
export default defineConfig({
  testDir: "./e2e",
  testMatch: ["**/catalog-release.spec.ts", "**/*.catalog.spec.ts"],
  timeout: 45000,
  projects: [
    { name: "catalog-desktop", use: { ...devices["Desktop Chrome"], ...chromium } },
    { name: "catalog-mobile", use: { ...devices["Pixel 7"], ...chromium } },
    { name: "catalog-webkit", use: { ...devices["iPhone 13"] } },
  ],
  use: { baseURL, trace: "retain-on-failure" },
  webServer: process.env.CATALOG_URL ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    env: { PIXELDRAG_FIXTURE_BUILD: "0" },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120000,
  },
});
