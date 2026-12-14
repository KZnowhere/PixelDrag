import { test, expect } from "@playwright/test";
import { createProfile, openGame, waitSaved } from "./helpers";

test("normal build exposes no prototype cars even through direct route queries", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  for (const path of ["/", "/garage", "/garage?tab=tune", "/garage?tab=events&section=rivals", "/shop?tab=cars&id=prototype-rwd", "/shop?tab=parts", "/play", "/play?view=bench", "/play?boss=quay"]) {
    await openGame(page, path);
    await expect(page.getByRole("heading", { name: "No released vehicles yet" })).toBeVisible();
    await expect(page.locator(".sprite-car,canvas,.driving-grid")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /buy|start clock|claim arc/i })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("profile creation and reload remain available with zero cars", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Catalog Driver");
  await page.reload();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Catalog Driver");
  await waitSaved(page);
  await openGame(page, "/garage");
  await expect(page.getByRole("heading", { name: "No released vehicles yet" })).toBeVisible();
  await expect(page.getByText("15,000", { exact: false }).first()).toBeVisible();
});
