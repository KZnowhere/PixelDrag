import { test, expect, type Page } from "@playwright/test";
import { createProfile, openGame, readProfiles, waitSaved } from "./helpers";
import type { PlayerProfile } from "../src/game/domain/player";

const action = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
async function driver(page: Page) {
  return (await readProfiles(page)).profiles[0].current.progress.player as PlayerProfile;
}
async function race(page: Page) {
  await page.waitForSelector(".game-host canvas");
  await action(page, "Race · Rookie").click();
  await action(page, "Skip burnout").click();
  const tree = action(page, "Start tree");
  for (let i = 0; i < 20 && !(await tree.count()); i++) await page.clock.runFor(1000);
  await expect(tree).toBeEnabled();
  await tree.click();
  await page.clock.runFor(2070);
  await expect(page.locator(".signal")).toContainText("GO");
  await page.keyboard.down("w");
  for (let i = 0; i < 45 && !(await page.locator(".slip").count()); i++) await page.clock.runFor(1000);
  await page.keyboard.up("w");
  await expect(page.getByText("Victory", { exact: true })).toBeVisible();
  await action(page,"Claim reward").click();
  await expect(page.locator(".slip")).toHaveAttribute("data-pending-reward","false");
  await waitSaved(page);
  return driver(page);
}
test("dealer categories contain only the released D300", async ({ page }) => {
  await openGame(page, "/shop?tab=cars");
  const category = page.getByLabel("Category", { exact: true });
  for(const filter of ["D","RWD","diesel-truck"]) {
    await category.selectOption(filter);
    await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
    await expect(page.locator(".pager output")).toContainText("1 / 1");
  }
});
test.describe("profile events", () => {
  test.beforeEach(async ({ page }) => {
    await openGame(page);
    await createProfile(page, "Race tester");
    await openGame(page, "/shop?tab=cars");
    await page.getByLabel("Category", { exact: true }).selectOption("diesel-truck");
    await action(page, /^Buy/).click();
    await action(page, /^Confirm/).click();
    await expect(page.getByText("Owned · Drive")).toBeVisible();
    await waitSaved(page);
    expect((await driver(page)).credits).toBe(2500);
    await page.goto("about:blank");
    await page.clock.install({ time: new Date("2026-01-03T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-03T00:00:01Z"));
  });
  test("career wins settle once and persist through reload and rematch", async ({ page }) => {
    test.setTimeout(240000);
    await openGame(page, "/garage?tab=events&section=rivals");
    await page.getByRole("link", { name: "Challenge" }).click();
    const won = await race(page);
    expect(won.progression?.unlocks).toContain("rival-v1-quay");
    expect(won.xp).toBe(50);
    const slip = won.progression!.raceHistory[0];
    expect(slip).toMatchObject({ prize: 500, rival: "quay", won: true });
    expect(won.credits).toBe(2500 + slip.reward!);
    expect(won.ledger?.entries).toHaveLength(2);
    await expect(page.locator(".result-payout")).toContainText("50 XP");
    await page.reload();
    await expect(action(page, "Race · Rookie")).toBeVisible();
    expect((await driver(page)).credits).toBe(won.credits);
    const again = await race(page);
    expect(again.credits).toBe(won.credits + 250);
    expect(again.progression?.raceHistory[0].prize).toBe(0);
    expect(again.ledger?.entries).toHaveLength(3);
  });
  test("the paid stock cup locks hardware and resumes the next round after reload", async ({ page }) => {
    test.setTimeout(240000);
    await openGame(page, "/garage?tab=events");
    await action(page, "Next cup").click();
    await expect(page.getByText("Stock Cup", { exact: true })).toBeVisible();
    await action(page, "Enter cup").click();
    await action(page, "Pay 100 credits").click();
    await expect(page.getByRole("link", { name: "Race · Quarter-final" })).toBeVisible();
    await waitSaved(page);
    const entry = await driver(page);
    expect(entry.credits).toBe(2400);
    expect(entry.progression?.bracket?.field).toHaveLength(7);
    await openGame(page, "/shop?tab=parts");
    await page.getByRole("link", { name: "Race · Quarter-final" }).click();
    const round = await race(page);
    expect(round.progression?.bracket).toMatchObject({ id: entry.progression?.bracket?.id, round: 1 });
    await page.reload();
    await openGame(page, "/garage?tab=tune");
    await expect(page.getByRole("link", { name: "Race · Semi-final" })).toBeVisible();
    await action(page, "Forfeit").click();
    await action(page, "Confirm forfeit").click();
    await waitSaved(page);
    await expect.poll(async () => (await driver(page)).progression?.cupHistory?.[0].wins).toBe(1);
    await openGame(page, "/shop?tab=parts");
    await expect(page.getByRole("group", { name: "Catalog" })).toBeVisible();
  });
});
