import { test, expect } from "@playwright/test";
import { openOwnedGame, nav, createProfile, buyReleasedKairo, convertAWD, fundBuild, openGame } from "./helpers";

test("V01 selects and converts the released truck, keeps selection across routes and resets only preview", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Vehicle Tester");
  const id = await page.locator(".player-id code").innerText();
  await fundBuild(page);
  await buyReleasedKairo(page);
  await nav(page, "/garage");
  const selector = page.getByLabel("Preview vehicle", { exact: true });
  await expect(selector).toHaveValue("kairo-d300-ec-2026");
  await expect(page.locator(".specs")).toContainText("RWD");
  await nav(page, "/play?view=bench");
  await expect(page.getByText("Active preview: Kairo D300 Extended Cab 3.0T", { exact: true })).toBeVisible();
  await expect(page.locator(".game-host canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Start clock" }).click();
  await expect(page.getByRole("region", { name: "Game runtime diagnostics" })).toContainText("Status: running");
  await nav(page, "/garage");
  await convertAWD(page);
  await page.reload();await expect(page.locator(".specs")).toContainText("AWD");
  await nav(page, "/play?view=bench");
  await expect(page.getByText("Active preview: Kairo D300 Extended Cab 3.0T", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Game runtime diagnostics" })).toContainText("Tick: 0");
  await page.getByRole("button", { name: "Reset clock" }).click();
  await expect(page.getByText("Active preview: Kairo D300 Extended Cab 3.0T", { exact: true })).toBeVisible();
  await nav(page, "/profile");
  await expect(page.locator(".player-id code")).toHaveText(id);
  await page.reload();
  await expect(page.locator(".player-id code")).toHaveText(id);
  await nav(page, "/garage");
  await expect(selector).toHaveValue("kairo-d300-ec-2026");
});

test("garage inspects the released chassis and resolves its stock powertrain", async ({ page }) => {
  await openOwnedGame(page, "/garage");
  await page.locator(".inspect").click();
  const catalog = page.getByRole("dialog");
  await expect(catalog).toContainText("KD30-T 3.0 I4 diesel");
  await expect(catalog).toContainText("3.125 m");
  await catalog.getByRole("button",{name:"Factory"}).click();
  await expect(catalog).toContainText("1790 kg");
  await expect(catalog).toContainText("Double wishbone");
});

test("Play samples the throttle into the active engine and reset returns it to idle", async ({ page }) => {
  await openOwnedGame(page, "/play?view=bench");
  const rpm = page.getByLabel("Engine RPM");
  await expect(rpm).toHaveText("750");
  await page.getByRole("button", { name: "Start clock" }).click();
  await page.keyboard.down("w");
  try { await expect.poll(async () => Number(await rpm.textContent())).toBeGreaterThan(1800); }
  finally { await page.keyboard.up("w"); }
  await page.getByRole("button", { name: "Reset clock" }).click();
  await expect(rpm).toHaveText("750");
});

test("a clutch-assisted first gear launch accelerates the selected vehicle", async ({ page }) => {
  await openOwnedGame(page, "/play?view=bench");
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
