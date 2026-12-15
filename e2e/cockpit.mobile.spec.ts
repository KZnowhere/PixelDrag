import { test, expect } from "@playwright/test";
import { openOwnedGame } from "./helpers";

test("multi-touch sources survive other touches, capture loss, layout changes and dialogs", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium's touch injection protocol");
  await openOwnedGame(page, "/play");
  await page.getByRole("button", { name: "Drive", exact: true }).click();
  await page.getByRole("button", { name: "Automatic" }).click();
  await page.getByRole("button", { name: "Race · Solo" }).click();
  await page.waitForSelector(".game-host canvas");
  const cdp = await context.newCDPSession(page);
  const control = (id: string) => page.locator('[data-action="' + id + '"]');
  const point = async (action: string, id: number) => {
    const box = await control(action).boundingBox();
    if (!box) throw Error("Missing pedal " + action);
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  for (const [a, b] of [
    ["throttle", "shiftUp"],
    ["throttle", "clutch"],
    ["throttle", "brake"],
    ["brake", "clutch"],
  ]) {
    const p = await point(a, 1),
      q = await point(b, 2);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p, q] });
    await expect(control(a)).toHaveAttribute("aria-pressed", "true");
    await expect(control(b)).toHaveAttribute("aria-pressed", "true");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [q] });
    await expect(control(a)).toHaveAttribute("aria-pressed", "true");
    await expect(control(b)).toHaveAttribute("aria-pressed", "false");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect(control(a)).toHaveAttribute("aria-pressed", "false");
  }
  await cdp.detach();
  await page.keyboard.down("w");
  await expect(control("throttle")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(control("throttle")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Back to track" }).click();
  await page.keyboard.down("s");
  await page.evaluate(() => window.dispatchEvent(new Event("orientationchange")));
  await expect(control("brake")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.up("s");
});

test("notches and gesture areas stay clear in the race cockpit", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "CDP safe-area emulation");
  const cdp = await context.newCDPSession(page);
  const safe = { top: 8, right: 32, bottom: 20, left: 32 };
  await page.setViewportSize({ width: 844, height: 390 });
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: safe });
  await openOwnedGame(page, "/play");
  await page.getByRole("button", { name: "Race · Solo" }).click();
  await expect(page.locator(".driving-button").first()).toBeVisible();
  for (const control of await page.locator(".race-screen button,.ribbon,.dash").all()) {
    const box = await control.boundingBox();
    if (!box) throw Error("Control is missing");
    expect(box.x).toBeGreaterThanOrEqual(safe.left - 1);
    expect(box.y).toBeGreaterThanOrEqual(safe.top - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(844 - safe.right + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(390 - safe.bottom + 1);
  }
  await cdp.detach();
});
