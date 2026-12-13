import { test, expect } from "@playwright/test";
import { openGame, nav, createProfile } from "./helpers";

test("V01 selects stock prototypes, keeps selection across routes and resets only preview", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Vehicle Tester");
  const id = await page.locator(".player-id code").innerText();
  await nav(page, "/garage");
  const selector = page.getByLabel("Preview vehicle", { exact: true });
  await expect(selector).toHaveValue("prototype-rwd");
  await selector.selectOption("prototype-fwd");
  await expect(page.getByRole("main", { name: "Vehicle catalog" })).toContainText("1.6 L I4 petrol");
  await nav(page, "/play?view=bench");
  await expect(page.getByText("Active preview: Prototype FWD", { exact: true })).toBeVisible();
  await expect(page.locator(".game-host canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Start clock" }).click();
  await expect(page.getByRole("region", { name: "Game runtime diagnostics" })).toContainText("Status: running");
  await nav(page, "/garage");
  await selector.selectOption("prototype-awd-diesel");
  await expect(page.getByRole("main", { name: "Vehicle catalog" })).toContainText("2.8 L I4 turbo diesel");
  await nav(page, "/play?view=bench");
  await expect(page.getByText("Active preview: Prototype AWD Diesel", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Game runtime diagnostics" })).toContainText("Tick: 0");
  await page.getByRole("button", { name: "Reset clock" }).click();
  await expect(page.getByText("Active preview: Prototype AWD Diesel", { exact: true })).toBeVisible();
  await nav(page, "/profile");
  await expect(page.locator(".player-id code")).toHaveText(id);
  await page.reload();
  await expect(page.locator(".player-id code")).toHaveText(id);
  await nav(page, "/garage");
  await expect(selector).toHaveValue("prototype-rwd");
});

test("garage inspects the drag chassis and resolves its stock powertrain", async ({ page }) => {
  await openGame(page, "/garage");
  await page.getByLabel("Preview vehicle", { exact: true }).selectOption("rail-special");
  const catalog = page.getByRole("main", { name: "Vehicle catalog" });
  await expect(catalog.getByRole("heading", { name: "Rail Special" })).toBeVisible();
  await expect(catalog).toContainText("4.0 L V8 turbo petrol");
  await expect(catalog).toContainText("980 kg");
  await expect(catalog).toContainText("double-wishbone");
});

test("Play samples the throttle into the active engine and reset returns it to idle", async ({ page }) => {
  await openGame(page, "/play?view=bench");
  const rpm = page.getByLabel("Engine RPM");
  await expect(rpm).toHaveText("800");
  await page.getByRole("button", { name: "Start clock" }).click();
  await page.keyboard.down("w");
  try { await expect.poll(async () => Number(await rpm.textContent())).toBeGreaterThan(1800); }
  finally { await page.keyboard.up("w"); }
  await page.getByRole("button", { name: "Reset clock" }).click();
  await expect(rpm).toHaveText("800");
});

test("a clutch-assisted first gear launch accelerates the selected vehicle", async ({ page }) => {
  await openGame(page, "/play?view=bench");
  await page.getByRole("button", { name: "Start clock" }).click();
  await page.getByRole("region", { name: "Driving controls" }).focus();
  await page.keyboard.down("Space");
  await page.keyboard.press("e");
  await expect(page.getByLabel("Powertrain readings")).toContainText("Gear 1");
  await page.keyboard.up("Space");
  await page.keyboard.down("w");
  try { await expect.poll(async () => Number(await page.getByLabel("Road speed").textContent())).toBeGreaterThan(5); }
  finally { await page.keyboard.up("w"); }
});
