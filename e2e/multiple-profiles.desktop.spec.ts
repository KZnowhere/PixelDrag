import { test, expect } from "@playwright/test";
import { openGame, waitSaved, seedBeforeBoot, readSlot, readProfiles, v1 } from "./helpers";
test("F14 default LocalStorage profiles persist independently and preserve legacy source", async ({ page }) => {
  const source = { revision: 1, current: v1("Legacy Racer"), backup: v1("Previous") };
  await seedBeforeBoot(page, source);
  await openGame(page, "/profile");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Local profiles", exact: true });
  await expect(workspace.getByRole("button", { name: /Play as Legacy Racer.*active/ })).toBeDisabled();
  const create = async (name: string) => {
    await workspace.getByLabel("New profile name").fill(name);
    await workspace.getByRole("button", { name: "Create local profile", exact: true }).click();
    await expect(
      workspace.getByRole("button", { name: new RegExp("Play as " + name + ".*active") }),
    ).toBeDisabled();
  };
  await create("Alpha");
  await page.getByRole("button", { name: "Driver", exact: true }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Alpha");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  await create("Beta");
  await page.getByRole("button", { name: "Driver", exact: true }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Beta");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  await workspace.getByRole("button", { name: /Play as Alpha/ }).click();
  await page.getByRole("button", { name: "Driver", exact: true }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Alpha");
  await page.reload();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Alpha");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  await workspace.getByRole("button", { name: /Play as Beta/ }).click();
  await page.getByRole("button", { name: "Driver", exact: true }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Beta");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  await workspace.getByRole("button", { name: /Play as Legacy Racer/ }).click();
  await page.getByRole("button", { name: "Driver", exact: true }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Legacy Racer");
  await waitSaved(page);
  expect(await readSlot(page)).toEqual(source);
  expect((await readProfiles(page)).profiles.map((p) => p.current.progress.player.credits)).toEqual([
    12345, 15000, 15000,
  ]);
});
test("F14 real browser tabs reject stale profile writes", async ({ page, context }) => {
  await openGame(page, "/profile");
  await page.getByRole("button", { name: "Profiles", exact: true }).click();
  const local = page.getByRole("region", { name: "Local profiles", exact: true });
  await local.getByLabel("New profile name").fill("First");
  await local.getByRole("button", { name: "Create local profile" }).click();
  await expect(local.getByRole("button", { name: /Play as First.*active/ })).toBeDisabled();
  const other = await context.newPage();
  await openGame(other, "/profile?tab=profiles");
  const second = other.getByRole("region", { name: "Local profiles", exact: true });
  await expect(second.getByRole("button", { name: /Play as First.*active/ })).toBeDisabled();
  await local.getByLabel("New profile name").fill("Winner");
  await local.getByRole("button", { name: "Create local profile" }).click();
  await expect(local.getByRole("button", { name: /Play as Winner.*active/ })).toBeDisabled();
  await second.getByLabel("New profile name").fill("Stale");
  await second.getByRole("button", { name: "Create local profile" }).click();
  await expect(second.getByText(/Save changed in another tab/).first()).toBeVisible();
  expect((await readProfiles(page)).profiles.map((p) => p.current.progress.player.name)).toEqual([
    "First",
    "Winner",
  ]);
});
