import { test, expect } from "@playwright/test";
import { createProfile, nav, openOwnedGame, openGame,buyReleasedKairo, waitSaved } from "./helpers";

test("mobile navigation, touch controls and layout fit viewport", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Mobile Racer");
  await buyReleasedKairo(page);
  await nav(page, "/play?view=bench");
  await expect(page.locator(".game-host canvas")).toHaveCount(1);
  const throttle = page.getByRole("button", { name: /Throttle/ });
  await expect(throttle).toBeVisible();
  await throttle.tap();
  await expect(throttle).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await nav(page, "/settings");
  await page.getByLabel("Touch controls").selectOption("hide");
  await waitSaved(page);
  await nav(page, "/play?view=bench");
  await expect(throttle).toBeHidden();
  await nav(page, "/settings");
  await page.getByLabel("Touch controls").selectOption("show");
  await waitSaved(page);
  await page.reload();
  await expect(page.getByLabel("Touch controls")).toHaveValue("show");
  await nav(page, "/profile");
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Mobile Racer");
});

test("chromium emulated simultaneous touch and cancellation", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "CDP touch injection is Chromium-only");
  await openOwnedGame(page, "/play?view=bench");
  const panel = page.getByRole("region", { name: "Driving controls" });
  const throttle = panel.getByRole("button", { name: /Throttle/ });
  const clutch = panel.getByRole("button", { name: /Clutch/ });
  await panel.scrollIntoViewIfNeeded();
  const a = await throttle.boundingBox(), b = await clutch.boundingBox();
  if (!a || !b) throw new Error("Touch control bounds unavailable");
  const cdp = await context.newCDPSession(page);
  const touchPoints = [{ x: a.x + a.width / 2, y: a.y + a.height / 2, id: 1 }, { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }];
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [touchPoints[0]] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
    await expect(throttle).toHaveAttribute("aria-pressed", "true");
    await expect(clutch).toHaveAttribute("aria-pressed", "true");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect(throttle).toHaveAttribute("aria-pressed", "false");
    await expect(clutch).toHaveAttribute("aria-pressed", "false");
  } finally { await cdp.detach(); }
});
