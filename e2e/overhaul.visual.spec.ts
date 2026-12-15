import { test, expect, type Page } from "@playwright/test";
import { buyReleasedKairo, setupDriver, fixtureId, openGame, createProfile, waitSaved, readProfiles } from "./helpers";

const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [568, 320],
  [640, 360],
  [667, 375],
  [844, 390],
  [915, 412],
  [932, 430],
  [768, 1024],
  [1024, 768],
  [820, 1180],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
];
const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click({ timeout: 4500 });
async function inspect(page: Page) {
  return page.evaluate(() => {
    const errors: string[] = [];
    const root = document.documentElement,
      w = innerWidth,
      h = innerHeight;
    if (root.scrollHeight > h + 1 || root.scrollWidth > w + 1 || scrollX || scrollY)
      errors.push("overflow " + root.scrollWidth + "×" + root.scrollHeight);
    const active = document.querySelector("dialog[open]") ?? document;
    const controls = [
      ...active.querySelectorAll<HTMLElement>("button,a[href],input:not([hidden]),select"),
    ].filter((el) => el.offsetWidth && !el.matches(".skip-link"));
    for (const el of controls) {
      const b = el.getBoundingClientRect(),
        name = (el.getAttribute("aria-label") || el.innerText || el.tagName).slice(0, 24);
      if (b.left < -1 || b.right > w + 1 || b.top < -1 || b.bottom > h + 1) errors.push("outside " + name);
      const top = document.elementFromPoint(b.x + b.width * 0.5, b.y + b.height * 0.5);
      if (!el.contains(top) && getComputedStyle(el).pointerEvents !== "none") errors.push("covered " + name);
      if (el.matches(".slip .tabs button")) {
        const label = document.createRange();
        label.selectNodeContents(el);
        if (label.getClientRects().length > 1) errors.push("wrapped " + name);
      }
      if (
        el.matches("button") &&
        (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
      )
        errors.push("clipped " + name);
    }
    for (const el of active.querySelectorAll(
      ".nameplate,.panel,.ribbon,.signal,.dash,.driving-button,.race-actions",
    )) {
      const b = el.getBoundingClientRect();
      if (b.left < -1 || b.right > w + 1 || b.top < -1 || b.bottom > h + 1)
        errors.push("cut off " + el.className);
    }
    const pedals = [...document.querySelectorAll(".driving-button")].map((el) => el.getBoundingClientRect());
    for (const a of pedals)
      for (const b of pedals)
        if (
          a !== b &&
          Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
          Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1
        )
          errors.push("pedals overlap");
    return errors;
  });
}
async function gallery(page: Page, shot: (name: string) => Promise<void>) {
  await openGame(page);
  await shot("menu");
  await page.evaluate((id) => {
    const original = crypto.randomUUID.bind(crypto);
    crypto.randomUUID = () => {
      crypto.randomUUID = original;
      return id as typeof fixtureId;
    };
  }, fixtureId);
  await createProfile(page, "Rin");
  await openGame(page, "/shop?tab=cars");
  await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
  await shot("dealer");
  await page.getByRole("button", { name: /^Buy/ }).click();
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByText("Owned · Drive")).toBeVisible();
  await click(page, "Performance");
  await shot("parts");
  await click(page, "Drag radial");
  await page.getByRole("button", { name: /^Buy/ }).click();
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await click(page, "Inventory");
  await shot("inventory");
  await click(page, "Install");
  await waitSaved(page);
  await openGame(page);await shot("owned");
  await openGame(page, "/garage");
  await expect(page.getByText(/Drag radial/)).toBeVisible();
  await shot("garage");
  await click(page, "Appearance");
  await click(page, "Violet");
  await shot("customize");
  await click(page, "Apply");
  await waitSaved(page);
  await openGame(page, "/garage?tab=tune");
  await shot("tuning");
  await page.getByLabel("Tuning category").selectOption({ label: "Boost" });
  await page.getByRole("slider").fill("20");
  await click(page, "Torque");
  await shot("dyno");
  await click(page, "Dyno");
  await shot("sweep");
  await click(page, "Record pull");
  await click(page, "Apply");
  await waitSaved(page);
  await openGame(page, "/settings");
  await shot("settings");
  await openGame(page, "/profile");
  await click(page, "Career");
  await shot("career");
  await openGame(page, "/profile?tab=profiles");
  await shot("profiles");
  await openGame(page, "/garage");
  await click(page, "Performance");
  await shot("build");
  await openGame(page, "/garage?tab=events");
  await click(page,"Next cup");
  await expect(page.getByRole("button", { name: "Ineligible build" })).toBeDisabled();
  for (let i = 0; i < 2; i++) await click(page, "Next cup");
  await expect(page.getByRole("button", { name: "Enter cup" })).toBeEnabled();
  await shot("events");
  await click(page, "Rivals");
  await shot("rivals");
  await openGame(page, "/play");
  await page.waitForSelector(".game-host canvas");
  await shot("selection");
  await click(page, "Rival");
  await page.getByLabel("Opponent difficulty").selectOption("3");
  await expect(page.getByRole("button", { name: "Race · Normal" })).toBeVisible();
  await shot("opponent");
}
test("22 viewport sizes • primary scenes and settings", async ({ page }) => {
  const problems: string[] = [];
  async function check(name: string) {
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
      const errors = await inspect(page);
      if (errors.length) problems.push(name + " " + width + "×" + height + " " + errors.join(", "));
    }
  }
  await openGame(page, "/profile");
  await check("driver");
  await click(page, "Open game menu");
  await check("menu panel");
  await click(page, "Close");
  await gallery(page, check);
  await click(page, "Drive");
  await click(page, "Automatic");
  await click(page, "Race · Normal");
  await check("burnout");
  await click(page, "Pause");
  await check("pause");
  await click(page, "Reset");
  await openGame(page, "/garage");
  await click(page, "Specs");
  await check("specs");
  await click(page, "Class");
  await check("class");
  await click(page, "Close");
  await openGame(page, "/garage?tab=events");
  await click(page, "Goals");
  await check("goals");
  await openGame(page, "/settings");
  for (const tab of ["Display", "Audio", "Keyboard", "Drive", "Touch", "Gamepad", "Access", "Saves"]) {
    await page.getByLabel("Settings category").selectOption(tab);
    await check(tab);
  }
  expect(problems).toEqual([]);
});
for (const [title, width, height, dpr] of [
  ["desktop", 1280, 720, 1],
  ["phone", 390, 844, 2],
  ["landscape", 844, 390, 2],
  ["tablet", 768, 1024, 1],
] as const) {
  test.describe(title, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: title !== "desktop" });
    test("snapshot gallery and actual race", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const shot = async (name: string) => {
        await page.evaluate(() => document.fonts.ready);
        await page.mouse.move(0, 0);
        if (name === "opponent" || name === "selection")
          await expect
            .poll(() =>
              page
                .locator(".game-host canvas")
                .evaluate((el) => Math.abs(el.clientHeight - el.parentElement!.clientHeight)),
            )
            .toBeLessThan(2);
        expect(await inspect(page), name).toEqual([]);
        await expect(page).toHaveScreenshot("released-d300-" + title + "-" + name + ".png");
      };
      await gallery(page, shot);
      // Never replace performance.now() beneath an active simulation.
      await page.goto("about:blank");
      await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
      // Start the clock before remounting both RAF owners.
      await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
      await openGame(page, "/play");
      await page.waitForSelector(".game-host canvas");
      await click(page, "Race · Solo");
      // Whole 16 ms Playwright frames keep input at the same physical tick on all displays.
      await page.clock.runFor(624);
      await click(page, "Burnout");
      await page.keyboard.down("w");
      await page.clock.runFor(1248);
      await shot("burnout");
      await page.keyboard.up("w");
      await page.clock.runFor(1312);
      await click(page, "Finish");
      await click(page, "Stage");
      await page.clock.runFor(6000);
      await expect(page.getByRole("button", { name: "Start tree" })).toBeEnabled();
      await shot("staging");
      await click(page, "Start tree");
      await page.clock.runFor(2096);
      await expect(page.locator(".signal")).toContainText("GO");
      await page.keyboard.down("w");
      // Input can be delivered on either side of an animation frame. Capture
      // the same timed pass at the first simulation tick past 1.930 s ET.
      const elapsed = page.locator(".ribbon > span").last();
      await page.clock.runFor(2400);
      for (let frame = 0; frame < 7 && parseFloat(await elapsed.innerText()) < 1.93; frame++)
        await page.clock.runFor(16);
      await expect(elapsed).toHaveText(/^1\.93\d s$/);
      await shot("hud");
      for (let i = 0; i < 35 && !(await page.locator(".slip").count()); i++) await page.clock.runFor(1000);
      await page.keyboard.up("w");
      await expect(page.getByText("Time trial", { exact: true })).toBeVisible();
      await shot("results");
      await click(page, "Splits");
      await shot("splits");
      await click(page, "Telemetry");
      await shot("telemetry");
      await click(page, "Review");
      await shot("review");
      // Use the same simulated calendar as the run without installing a second clock.
      await openGame(page, "/garage?tab=events");
      await click(page, "Goals");
      await shot("goals");
      await waitSaved(page);
      const data = await readProfiles(page);
      expect(data.profiles[0].current.progress.player).toMatchObject({
        credits: 1800,
        stats: { racesCompleted: 1 },
        progression: { vehicles: [{ style: { paint: 5 }, installed: ["radial"], tune: { boost: 20 } }] },
      });
      expect(errors).toEqual([]);
    });
  });
}

test("resize through burnout, staging, active run and results across 22 dimensions", async ({ page }) => {
  await setupDriver(page); await page.goto("about:blank");
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  const issues: string[] = [];
  async function sweep(label: string) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.clock.runFor(48);
      await page.waitForTimeout(32);
      const errors = await inspect(page);
      if (errors.length) issues.push(label + " " + width + "×" + height + " " + errors.join(", "));
    }
  }
  await openGame(page, "/play");
  await page.waitForSelector(".game-host canvas");
  await click(page, "Rival");
  await page.getByLabel("Opponent difficulty").selectOption("1");
  await click(page, "Race · Rookie");
  await click(page, "Burnout");
  await sweep("burnout");
  await click(page, "Finish");
  await click(page, "Stage");
  for (let i = 0; i < 20 && !(await page.getByRole("button", { name: "Start tree" }).count()); i++)
    await page.clock.runFor(1000);
  await sweep("staging");
  await click(page, "Start tree");
  await page.clock.runFor(2050);
  await expect(page.locator(".signal")).toContainText("GO");
  await page.keyboard.down("w");
  await page.clock.runFor(1600);
  await sweep("hud");
  await page.keyboard.up("w");
  await page.keyboard.down("w");
  for (let i = 0; i < 50 && !(await page.locator(".slip").count()); i++) await page.clock.runFor(1000);
  await page.keyboard.up("w");
  await expect(page.locator(".slip")).toContainText("Trap");
  await expect(page.locator(".slip")).toHaveAttribute("data-pending-reward", "true");
  await sweep("pending reward");
  await click(page, "Claim reward");
  await expect(page.locator(".slip")).toHaveAttribute("data-pending-reward", "false");
  await waitSaved(page);
  await sweep("results");
  await click(page, "Splits");
  await sweep("splits");
  await click(page, "Telemetry");
  await sweep("telemetry");
  await click(page, "Review");
  await sweep("review");
  expect(issues).toEqual([]);
});

test("same time slip at 60 and 30 fps with different graphics, viewport and controls", async ({
  browser,
  baseURL,
}) => {
  const run = async (display: "desktop" | "portrait" | "landscape") => {
    const compact = display !== "desktop";
    const landscape = display === "landscape";
    const page = await browser.newPage({
      baseURL,
      viewport: landscape ? { width: 844, height: 390 }
        : compact ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      deviceScaleFactor: landscape ? 2 : 1,
      reducedMotion: "no-preference",
    });
    try {
      await openGame(page);
      await createProfile(page);
      await buyReleasedKairo(page);
      if (compact) {
        await openGame(page, "/settings");
        await page.getByLabel("Settings category").selectOption("Display");
        await page.getByLabel("Graphics detail").selectOption("simple");
        await page.getByLabel("FPS limit").selectOption("30");
        await waitSaved(page);
      }
      await page.goto("about:blank");
      await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
      await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
      await openGame(page, "/play");
      const canvas = page.locator(".game-host canvas");
      await expect(canvas).toBeVisible();
      await click(page, "Race · Solo");
      await click(page, "Skip burnout");
      await page.clock.runFor(6400);
      await click(page, "Start tree");
      await page.clock.runFor(2112);
      await expect(page.locator(".signal")).toContainText("GO");
      if (compact) {
        await page.locator('[data-action="throttle"]').hover();
        await page.mouse.down();
      } else await page.keyboard.down("w");

      // Count actual strip updates, independently of the browser clock.
      const counter = await canvas.evaluateHandle((el) => {
        let draws = 0;
        const observer = new MutationObserver(() => draws++);
        observer.observe(el, { attributes: true, attributeFilter: ["data-tick"] });
        return () => {
          observer.disconnect();
          return draws;
        };
      });
      await page.clock.runFor(2000);
      const draws = await counter.evaluate((read) => read());
      expect(Math.abs(draws - (compact ? 60 : 120))).toBeLessThanOrEqual(2);
      for (let i = 0; i < 35 && !(await page.locator(".slip").count()); i++) await page.clock.runFor(1000);
      if (compact) await page.mouse.up();
      else await page.keyboard.up("w");
      await expect(page.locator(".slip")).toContainText("Time trial");
      const result = await page.locator(".slip .finish-metrics").textContent();
      await click(page, "Splits");
      const splits = await page.getByRole("table").innerText();
      await waitSaved(page);
      const finish = await page.evaluate(() => {
        const save = JSON.parse(localStorage.getItem("pixeldrag-profiles-v1")!);
        const { etMs, rtMs, trapMps } = save.profiles[0].current.progress.player.progression.raceHistory[0];
        return { etMs, rtMs, trapMps };
      });
      expect(finish.etMs).toBeGreaterThan(0);
      return { result, splits, finish };
    } finally {
      await page.close();
    }
  };
  const desktop = await run("desktop");
  expect(await run("portrait")).toEqual(desktop);
  // This DPR and aspect ratio produce a non-integer Phaser display scale.
  expect(await run("landscape")).toEqual(desktop);
});
