import { defineConfig } from "@playwright/test";
const baseURL = process.env.VISUAL_URL ?? "http://127.0.0.1:3102";
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.visual.spec.ts",
  timeout: 240000,
  workers: 2,
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    reducedMotion: "reduce",
    locale: "en-US",
    timezoneId: "UTC",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: process.env.VISUAL_URL
    ? undefined
    : { command: "npm run build && npm run start -- --hostname 127.0.0.1 --port 3102", env: { PIXELDRAG_FIXTURE_BUILD: "1" }, url: baseURL, reuseExistingServer: false, timeout: 240000 },
  snapshotPathTemplate: "{testDir}/art-baselines/{arg}{ext}",
  expect: {
    toHaveScreenshot: { scale: "css", animations: "disabled", maxDiffPixelRatio: 0.002, threshold: 0.12 },
  },
});
