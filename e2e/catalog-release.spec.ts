import { test, expect } from "@playwright/test";
import { createProfile, openGame, waitSaved, seedBeforeBoot, readSlot, readProfiles, v1 } from "./helpers";

test("normal build exposes no prototype cars even through direct route queries", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  for (const path of ["/", "/garage", "/garage?tab=tune", "/garage?tab=events&section=rivals", "/shop?tab=cars&id=prototype-rwd", "/shop?tab=parts", "/play", "/play?view=bench", "/play?boss=quay"]) {
    await openGame(page, path);
    if (path.startsWith("/shop")) {
      await expect(page.locator(".sprite-car")).toHaveAttribute("data-sprite", "kairo-d300-ec");
      await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
    } else {
      await expect(page.getByRole("heading", { name: "No playable vehicle selected" })).toBeVisible();
      await expect(page.locator(".sprite-car,canvas,.driving-grid")).toHaveCount(0);
    }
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
  await expect(page.getByRole("heading", { name: "No playable vehicle selected" })).toBeVisible();
  await expect(page.getByText("15,000", { exact: false }).first()).toBeVisible();
});


test("empty garage links to the released catalog without enabling race controls", async ({ page }) => {
  await openGame(page);
  const notice = page.getByRole("region", { name: "Vehicle catalog status" });
  await notice.getByRole("link", { name: "Garage", exact: true }).click();
  await expect(page).toHaveURL(/\/garage$/);
  await expect(notice.getByRole("heading", { name: "No playable vehicle selected" })).toBeVisible();
  await notice.getByRole("link", { name: "Dealership", exact: true }).click();
  await expect(page).toHaveURL(/\/shop\?tab=cars$/);
  await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
  await page.getByLabel("Category", { exact: true }).selectOption("FWD");
  await page.getByRole("button", { name: "Clear filter" }).click();
  await expect(page.locator(".pager output")).toContainText("1 / 1");
  await openGame(page, "/garage");
  await notice.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator(".sprite-car,canvas")).toHaveCount(0);
});


test("legacy vehicle and tuning survive migration, a new purchase and reload", async ({ page }) => {
  const old = v1("Legacy Driver");
  const configuration = { vehicleId: "prototype-rwd", engineId: "petrol-i6-turbo", transmissionId: "manual-6-sport", layout: "RWD" };
  const progression = { version: 1, avatar: null, createdAt: null, lastPlayedAt: null, reputation: 5,
    vehicles: [{ id: "old-owned", configuration, tune: { final: 3.5 }, style: { paint: 2 } }],
    activeVehicleId: "old-owned", parts: [],
    builds: [{ id: "old-build", vehicleId: "old-owned", configuration }],
    tuningPresets: [{ id: "old-preset", vehicleId: "old-owned", name: "Quarter", values: { final: 3.5 } }],
    raceHistory: [], achievements: ["first-race"], unlocks: ["garage"] };
  const current = { ...old, progress: { ...old.progress, player: { ...old.progress.player, credits: 15000, progression } } };
  const source = { revision: 1, current, backup: current };
  await seedBeforeBoot(page, source);
  await openGame(page, "/garage");
  await expect(page.getByRole("region", { name: "Saved vehicle archive" })).toBeVisible();
  await expect(page.getByText("prototype-rwd", { exact: true })).toBeVisible();
  await expect(page.locator(".sprite-car,canvas")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Saved vehicle archive" })).toBeVisible();
  await waitSaved(page);
  const profiles = await readProfiles(page);
  expect(profiles.profiles[0].current.progress.player).toMatchObject({ credits: 15000, progression });
  expect(profiles.profiles[0].current.version).toBe(2);
  await openGame(page, "/shop?tab=cars");
  await page.getByRole("button", { name: /^Buy/ }).click();
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await page.getByText("Owned · Drive").click();
  await expect(page.locator(".sprite-car")).toHaveAttribute("data-sprite", "kairo-d300-ec");
  await waitSaved(page);
  await page.reload();
  await page.getByRole("link", { name: "Saved vehicle archive" }).click();
  await expect(page.getByText("prototype-rwd", { exact: true })).toBeVisible();
  const driver = (await readProfiles(page)).profiles[0].current.progress.player;
  expect(driver.credits).toBe(2500);
  expect(driver.progression.vehicles[0]).toEqual(progression.vehicles[0]);
  expect(driver.progression.vehicles[1].configuration.vehicleId).toBe("kairo-d300-ec-2026");
  expect(driver.progression.builds).toEqual(progression.builds);
  expect(driver.progression.tuningPresets).toEqual(progression.tuningPresets);
  expect(await readSlot(page)).toEqual(source);
});


test("unavailable legacy cup remains saved until explicit closure without payout", async ({ page }) => {
  const old = v1("Legacy Cup Driver");
  const configuration = { vehicleId: "prototype-rwd", engineId: "petrol-i6-turbo", transmissionId: "manual-6-sport", layout: "RWD" };
  const field = Array.from({length:7}, (_,i)=>({vehicle:"prototype-rwd",seed:i+1,difficulty:1}));
  const bracket = { version:1, id:"old-cup", cup:"open", owner:"old-owned",
    lock:JSON.stringify([configuration.vehicleId,configuration.engineId,configuration.transmissionId,configuration.layout,[],[],[]]),
    round:1,field,opponents:[field[0],field[2],field[3]] };
  const progression = { version:1, avatar:null,createdAt:null,lastPlayedAt:null,reputation:5,
    vehicles:[{id:"old-owned",configuration}],activeVehicleId:"old-owned",parts:[],builds:[],tuningPresets:[],
    raceHistory:[],achievements:[],unlocks:["blueprint-arc"],bracket };
  const current = {...old,progress:{...old.progress,player:{...old.progress.player,progression}}};
  const source = {revision:1,current,backup:current};
  await seedBeforeBoot(page,source);
  await openGame(page,"/play?mode=cup");
  const close = page.getByRole("button",{name:"Archive unavailable cup"});
  await expect(close).toBeVisible();
  await expect(page.locator("canvas,.driving-grid")).toHaveCount(0);
  expect((await readProfiles(page)).profiles[0].current.progress.player.progression.bracket).toEqual({...bracket, version:2});
  page.once("dialog", dialog=>dialog.dismiss());
  await close.click();
  await expect(close).toBeVisible();
  expect((await readProfiles(page)).profiles[0].current.progress.player.credits).toBe(12345);
  page.once("dialog", dialog=>dialog.accept());
  await close.click();
  await expect(close).toHaveCount(0);
  await waitSaved(page);
  const after = (await readProfiles(page)).profiles[0].current.progress.player;
  expect(after.credits).toBe(12345);
  expect(after.progression.bracket).toBeUndefined();
  expect(after.progression.cupHistory).toEqual([{id:"old-cup",cup:"open",wins:1}]);
  expect(after.progression.vehicles).toEqual(progression.vehicles);
  expect(after.progression.unlocks).toEqual(["blueprint-arc"]);
  expect(await readSlot(page)).toEqual(source);
  await page.reload();
  await expect(close).toHaveCount(0);
});


test("zero-car screens keep essential navigation within representative viewports", async ({ page }) => {
  test.setTimeout(90000);
  for (const [width, height] of [[320,568], [568,320], [390,844], [844,390], [768,1024], [1280,720], [1920,1080]]) {
    await page.setViewportSize({ width, height });
    for (const route of ["/", "/garage", "/shop?tab=cars", "/play?mode=quick"]) {
      await openGame(page, route);
      const notice = page.getByRole("region", { name: "Vehicle catalog status" });
      const showroom = route.startsWith("/shop");
      if (showroom) await expect(page.locator(".sprite-car")).toHaveAttribute("data-sprite", "kairo-d300-ec");
      else await expect(notice.getByRole("heading", { name: "No playable vehicle selected" })).toBeVisible();
      const boxes = await page.locator(showroom ? ".shop-floor h2, .shop-floor a.button, .shop-floor select" : ".catalog-notice h2, .catalog-notice a.button").evaluateAll(nodes => nodes.map(node => {
        const r = node.getBoundingClientRect();
        return { text: node.textContent, left: r.left, top: r.top, right: r.right, bottom: r.bottom,
          width: innerWidth, height: innerHeight };
      }));
      expect(boxes.length).toBeGreaterThan(2);
      for (const b of boxes) {
        expect(b.left, b.text ?? "").toBeGreaterThanOrEqual(-1);
        expect(b.top, b.text ?? "").toBeGreaterThanOrEqual(-1);
        expect(b.right, b.text ?? "").toBeLessThanOrEqual(b.width + 1);
        expect(b.bottom, b.text ?? "").toBeLessThanOrEqual(b.height + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 &&
        document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
    }
  }
});
