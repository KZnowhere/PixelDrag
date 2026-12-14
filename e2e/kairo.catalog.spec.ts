import { test, expect, type Page } from "@playwright/test";
import { createProfile, openGame, readProfiles, waitSaved } from "./helpers";
import type { PlayerProfile } from "../src/game/domain/player";

const id = "kairo-d300-ec-2026";
const button = (page: Page, name: RegExp | string) => page.getByRole("button", { name, exact: true });
const profile = async (page: Page) => (await readProfiles(page)).profiles[0].current.progress.player as PlayerProfile;

async function buy(page: Page, funded = false) {
  await openGame(page);
  await createProfile(page, "Kairo Driver");
  if (funded) {
    // Fund only this new test profile, before its first wallet transaction.
    await page.evaluate(() => {
      const key = "pixeldrag-profiles-v1", state = JSON.parse(localStorage.getItem(key)!);
      state.profiles[0].current.progress.player.credits = 60000;
      localStorage.setItem(key, JSON.stringify(state));
    });
  }
  await openGame(page, "/shop?tab=cars&id=" + id);
  await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
  await expect(button(page, /^Buy/)).toContainText("12,500");
  await button(page, /^Buy/).click();
  await button(page, /^Confirm/).click();
  await page.getByText("Owned · Drive").click();
  await expect(page.locator(".sprite-car")).toHaveAttribute("data-sprite", "kairo-d300-ec");
}

test("quotes all four D300 builds without charging a new driver and retains independent garage edits", async ({ page }) => {
  await buy(page);
  await button(page, "Presets").click();
  for (const name of ["Factory Stock", "Street Diesel", "Drag Street", "Pro Diesel Drag"]) {
    await page.getByLabel("Reference build").selectOption({ label: name });
    await expect(page.locator(".nameplate small")).toContainText(name);
  }
  await button(page, /^Review build/).click();
  await expect(button(page, /^Confirm/)).toBeDisabled();
  await button(page, "Close").click();
  await button(page, "Style").click();
  await button(page, "Violet").click();
  for (const [slot, choice] of [["finish", "Matte"], ["hood", "Carbon"], ["cover", "Tonneau"], ["pipe", "Side exit"]]) {
    await page.getByLabel("Appearance").selectOption(slot);
    await button(page, choice).click();
  }
  await button(page, "Apply").click();
  await waitSaved(page);
  await page.getByText("Tune", { exact: true }).click();
  await page.getByLabel("Tuning category").selectOption({ label: "Gear 1 · Ratio" });
  await button(page, "Increase").click();
  await button(page, "Apply").click();
  await waitSaved(page);
  await page.reload();
  await page.getByLabel("Tuning category").selectOption({ label: "Gear 1 · Ratio" });
  await expect(page.getByRole("slider")).toHaveValue("4.509");
  expect(await profile(page)).toMatchObject({
    credits: 2500,
    progression: { vehicles: [{ configuration: { vehicleId: id }, style: { paint: 5, finish: 1, hood: 1, cover: 1, pipe: 2 }, tune: { gear0: 4.509 } }] },
  });
});

test("installs and saves a Pro diesel, converts both axles and reaches the finish", async ({ page }) => {
  test.setTimeout(110000);
  await buy(page, true);
  await button(page, "Presets").click();
  await page.getByLabel("Reference build").selectOption({ label: "Pro Diesel Drag" });
  await button(page, /^Review build/).click();
  await button(page, /^Confirm/).click();
  await expect(page.getByLabel("Preview vehicle")).toHaveValue(id);
  await waitSaved(page);
  const pro = await profile(page);
  expect(pro.credits).toBe(60000 - 12500 - 26210);
  expect(pro.progression?.vehicles[0].installed).toContain("kd-compound");
  await button(page, "Build").click();
  await page.getByLabel("Assembly").selectOption("Drivetrain");
  await page.getByLabel("Drivetrain", { exact: true }).selectOption("AWD");
  await button(page, /^Apply/).click();
  await expect(button(page, /^Apply/)).toBeDisabled();
  await waitSaved(page);
  await page.reload();
  await expect(page.locator(".specs")).toContainText("AWD");
  expect((await profile(page)).progression?.vehicles[0]).toMatchObject({
    configuration: { vehicleId: id, transmissionId: "kd4-drag", layout: "AWD" },
    style: { bar: 1, chute: 1 }, tune: { height: -40 },
  });
  await page.goto("about:blank");
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  await openGame(page, "/play");
  await page.waitForSelector(".game-host canvas");
  await button(page, "Race · Solo").click();
  await button(page, "Skip burnout").click();
  for (let i = 0; i < 20 && !(await button(page, "Start tree").count()); i++) await page.clock.runFor(1000);
  await button(page, "Start tree").click();
  await page.clock.runFor(2112);
  await expect(page.locator(".signal")).toContainText("GO");
  await page.keyboard.down("w");
  for (let i = 0; i < 35 && !(await page.locator(".slip").count()); i++) await page.clock.runFor(1000);
  await page.keyboard.up("w");
  await expect(page.locator(".slip")).toContainText("Trap");
  await waitSaved(page);
  expect((await profile(page)).progression?.raceHistory[0]).toMatchObject({ vehicleId: id, distanceId: "quarter" });
});
