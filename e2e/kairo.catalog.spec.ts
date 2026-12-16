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
  await expect(page.locator(".nameplate small")).toContainText("Factory Stock");
  await expect(button(page, /^Buy/)).toContainText("12,500");
  await button(page, /^Buy/).click();
  await expect(page.getByRole("dialog")).toContainText("Factory Stock — no aftermarket parts included.");
  await button(page, /^Confirm/).click();
  await page.getByText("Owned · Drive").click();
  await expect(page.locator(".sprite-car")).toHaveAttribute("data-sprite", "kairo-d300-ec");
}

test("keeps factory garage controls visible on narrow and short displays", async ({ page }) => {
  test.setTimeout(75000);
  await buy(page);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.locator(".nameplate").evaluate(el =>
      el.getBoundingClientRect().right <= document.querySelector(".bay .inspect")!.getBoundingClientRect().left
    )).toBe(true);
    await expect(button(page, "Presets")).toHaveCount(0);
    await button(page, "Appearance").click();
    await expect(page.getByLabel("Appearance")).toBeInViewport({ ratio: 1 });
    await expect(button(page, "Apply")).toBeInViewport({ ratio: 1 });
    await button(page, "Overview").click();
  }
});

test("retires complete builds without charging a new driver and retains independent garage edits", async ({ page }) => {
  await buy(page);
  await openGame(page, "/garage?tab=presets");
  await expect(button(page, "Overview")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Presets")).toHaveCount(0);
  await expect(page.getByLabel("Reference build")).toHaveCount(0);
  await expect(button(page, /^Review build/)).toHaveCount(0);
  await button(page, "Appearance").click();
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

test("fits a turbo and front tires separately and removes the out-of-range boost tune", async ({ page }) => {
  await buy(page);
  await openGame(page, "/shop?tab=parts");
  for (const [slot, name] of [["Induction", "KD quick vane"], ["Front tires", "Front sport"]]) {
    await button(page, "Performance").click();
    await page.getByLabel("Category", { exact: true }).selectOption(slot);
    await button(page, name).click();
    await button(page, /^Buy/).click();
    await button(page, /^Confirm/).click();
    await button(page, "Inventory").click();
    await button(page, name).click();
    await button(page, "Install").click();
    await expect(button(page, "Remove")).toBeVisible();
    await waitSaved(page);
  }
  expect((await profile(page)).credits).toBe(740);
  await openGame(page, "/garage?tab=tune");
  await page.getByLabel("Tuning category").selectOption({ label: "Boost" });
  await expect(page.getByRole("slider", { name: "Boost" })).toHaveValue("205");
  await button(page, "Decrease").click();
  await button(page, "Apply").click();
  await waitSaved(page);
  expect((await profile(page)).progression?.vehicles[0].tune?.boost).toBe(204);
  await openGame(page, "/shop?tab=inventory");
  await button(page, "KD quick vane").click();
  await button(page, "Remove").click();
  await waitSaved(page);
  await page.reload();
  await expect(button(page, "Install")).toBeVisible();
  const vehicle = (await profile(page)).progression!.vehicles[0];
  expect(vehicle.installed).toEqual(["front-sport"]);
  expect(vehicle.tune?.boost).toBeUndefined();
});

test("installs and saves an individual turbo, converts both axles and reaches the finish", async ({ page, browserName }) => {
  test.setTimeout(browserName === "webkit" ? 420000 : 110000);
  await buy(page, true);
  await openGame(page, "/shop?tab=parts");
  await button(page, "Performance").click();
  await page.getByLabel("Category", { exact: true }).selectOption("Induction");
  await button(page, "KD quick vane").click();
  await button(page, /^Buy/).click();
  await button(page, /^Confirm/).click();
  await button(page, "Inventory").click();
  await button(page, "KD quick vane").click();
  await button(page, "Install").click();
  await waitSaved(page);
  expect((await profile(page)).credits).toBe(60000 - 12500 - 1550);
  expect((await profile(page)).progression?.vehicles[0].installed).toEqual(["kd-vgt"]);
  await openGame(page, "/garage");
  await button(page, "Performance").click();
  await page.getByLabel("Assembly").selectOption("Drivetrain");
  await page.getByLabel("Drivetrain", { exact: true }).selectOption("AWD");
  await button(page, /^Apply/).click();
  await expect(button(page, /^Apply/)).toBeDisabled();
  await waitSaved(page);
  await page.reload();
  await expect(page.locator(".specs")).toContainText("AWD");
  expect((await profile(page)).progression?.vehicles[0]).toMatchObject({
    configuration: { vehicleId: id, transmissionId: "kd6-manual", layout: "AWD" },
    installed: ["kd-vgt"],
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


test("separates cosmetic inventory and exhaust equipment without replacing performance hardware", async ({ page }) => {
  await buy(page);
  await openGame(page,"/shop?tab=parts");
  for (const [category,name] of [["Exhaust","Equal length header"],["Cosmetic","Burnt tip"],["Wheels","Gold mesh"]]) {
    await button(page,category === "Cosmetic" ? "Cosmetics" : "Performance").click();
    if (category !== "Cosmetic") await page.getByLabel("Category",{exact:true}).selectOption(category);
    await button(page,name).click();
    await button(page,/^Buy/).click();
    await button(page,/^Confirm/).click();
    await button(page,"Inventory").click();
    await page.getByLabel("Category",{exact:true}).selectOption(category);
    await button(page,name).click();
    await button(page,"Install").click();
    await expect(button(page,"Remove")).toBeVisible();
    await waitSaved(page);
  }
  expect((await profile(page)).progression?.vehicles[0].installed).toEqual(["header","titanium","gold"]);
  expect((await profile(page)).credits).toBe(1430);
  await openGame(page,"/garage");
  await button(page,"Appearance").click();
  await page.getByLabel("Appearance").selectOption("wheel");
  await button(page,"White").click();
  await button(page,"Apply").click();
  await waitSaved(page);
  const edited = (await profile(page)).progression!.vehicles[0];
  expect(edited.style?.wheelOverride).toBe(2);
  expect(edited.installed).toEqual(["header","titanium","gold"]);
  page.once("dialog", d=>d.accept());
  await button(page,"Restore appearance").click();
  await waitSaved(page);
  await page.reload();
  const p = await profile(page);
  expect(p.credits).toBe(1430);
  expect(p.progression?.vehicles[0].installed).toEqual(["header","gold"]);
  expect(p.progression?.vehicles[0].style).toEqual({});
  expect(p.progression?.parts.find(r=>r.partId==="titanium")?.quantity).toBe(1);
});


test("CP05 separates storefronts and keeps appearance previews out of saves", async ({ page }) => {
  test.setTimeout(90000);
  await buy(page);
  const before = await profile(page);
  await openGame(page, "/shop?tab=parts");
  await expect(button(page, "Performance")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByLabel("Category",{exact:true}).locator("option[value='Exhaust tip']")).toHaveCount(0);
  await button(page,"Cosmetics").click();
  await expect(button(page,"Burnt tip")).toBeVisible();
  await expect(button(page,"Equal length header")).toHaveCount(0);
  await expect(page.getByText("Appearance only · No performance change")).toBeVisible();
  await button(page,"Preview").click();
  await button(page,"Current").click();
  await button(page,/^Buy/).click();
  await button(page,"Close").click();
  expect(await profile(page)).toEqual(before);
  await page.getByRole("link",{name:"Free appearance options"}).click();
  await expect(button(page,"Appearance")).toHaveAttribute("aria-pressed","true");
  await button(page,"Violet").click();
  await button(page,"Cancel").click();
  await expect(button(page,"Apply")).toBeDisabled();
  expect(await profile(page)).toEqual(before);
  await button(page,"Ocean").click();
  await button(page,"Apply").click();
  await waitSaved(page);
  expect((await profile(page)).progression?.vehicles[0].style?.paint).toBe(4);
  expect((await profile(page)).credits).toBe(before.credits);
  expect((await profile(page)).progression?.parts).toEqual(before.progression?.parts);
  for (const [width,height] of [[320,568],[568,320],[390,844],[844,390],[768,1024],[1280,720],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await openGame(page,"/shop?tab=cosmetics");
    await expect(button(page,"Cosmetics")).toBeInViewport({ratio:1});
    await expect(button(page,/^Buy/)).toBeInViewport({ratio:1});
    await expect(page.getByRole("link",{name:"Free appearance options"})).toBeInViewport({ratio:1});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      document.documentElement.scrollHeight<=innerHeight+1)).toBe(true);
    await openGame(page,"/garage?tab=appearance");
    await expect(page.getByLabel("Appearance")).toBeInViewport({ratio:1});
    await expect(button(page,"Apply")).toBeInViewport({ratio:1});
  }
});


test("CP06 shares modular trim across garage, cosmetic shop and race orientation changes", async ({ page }) => {
  test.setTimeout(90000);
  await buy(page);
  await button(page,"Appearance").click();
  await button(page,"Ocean").click();
  for (const [field,choice] of [["wheel","White"],["hood","Carbon"],["flares","Wide arch"],["bar","Wheelie bar"],["chute","Parachute"],["pipe","Side exit"]]) {
    await page.getByLabel("Appearance").selectOption(field);
    await button(page,choice).click();
  }
  await button(page,"Apply").click();
  await waitSaved(page);
  await page.getByRole("link",{name:"Body parts",exact:true}).click();
  for (const [section,slot,label] of [["front","frontBumper","Drag open"],["front","lip","Extended drag splitter"],
    ["rear","rearBumper","Minimal drag"],["side","skirts","Extended drag"]]) {
    await page.getByLabel("Body category").selectOption(section);
    await page.getByLabel("Mount",{exact:true}).selectOption(slot);
    await button(page,label).click();
    await button(page,"Install").click();
    await waitSaved(page);
  }
  expect((await profile(page)).progression?.vehicles[0].body).toMatchObject({
    frontBumper:"drag",rearBumper:"drag",lip:"drag",skirts:"drag",
  });
  await openGame(page,"/garage?tab=appearance");
  const car = page.locator(".bay .sprite-car");
  const key = await car.getAttribute("data-visual-key");
  expect(key).toBeTruthy();
  const before = await profile(page);
  const image = await car.evaluate(el=>getComputedStyle(el).backgroundImage);
  expect(image).toContain("data:image/png");
  for (const [width,height] of [[390,844],[844,390],[320,568],[568,320]]) {
    await page.setViewportSize({width,height});
    await expect(car).toHaveAttribute("data-visual-key",key!);
    expect(await car.evaluate(el=>getComputedStyle(el).backgroundImage)).toBe(image);
  }
  await openGame(page,"/shop?tab=cosmetics");
  // Toggle off the temporary tip preview to see the same saved build.
  await button(page,"Preview").click();
  await expect(page.locator(".bay .sprite-car")).toHaveAttribute("data-visual-key",key!);
  await openGame(page,"/play");
  await button(page,"Race · Solo").click();
  const canvas=page.locator(".game-host canvas");
  await expect(canvas).toHaveAttribute("data-player-visual-key",key!);
  for(const [width,height] of [[390,844],[844,390]]) {
    await page.setViewportSize({width,height});
    await expect(canvas).toHaveAttribute("data-player-visual-key",key!);
  }
  const after=await profile(page);
  expect(after.progression?.vehicles).toEqual(before.progression?.vehicles);
  expect(after.credits).toBe(before.credits);
});

test("vehicle zoom and appearance comparison leave the saved build untouched",async({page})=>{
  await buy(page);
  await button(page,"Appearance").click();
  const before=await profile(page);
  const car=page.locator(".bay .sprite-car");
  const key=await car.getAttribute("data-visual-key");
  const width=await car.evaluate(el=>el.getBoundingClientRect().width);
  await button(page,"Vehicle zoom").click();
  await expect.poll(()=>car.evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(width*1.15);
  await button(page,"Ocean").click();
  await expect(car).not.toHaveAttribute("data-visual-key",key!);
  await button(page,"Preview").click();
  await expect(car).toHaveAttribute("data-visual-key",key!);
  await button(page,"Current").click();
  await expect(car).not.toHaveAttribute("data-visual-key",key!);
  await button(page,"Vehicle zoom").click();
  await expect.poll(()=>car.evaluate(el=>el.getBoundingClientRect().width)).toBeCloseTo(width,1);
  expect(await profile(page)).toEqual(before);
});


test("FR04 keeps the dealership stock-only after individual customization and links to owned inventory", async ({ page }) => {
  await buy(page);
  await expect(page.getByRole("link", { name: "Inventory", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Inventory", exact: true }).click();
  await expect(button(page, "Inventory")).toHaveAttribute("aria-pressed", "true");
  await openGame(page, "/garage?tab=appearance");
  await page.getByLabel("Appearance").selectOption("hood");
  await button(page, "Carbon").click();
  await button(page, "Apply").click();
  await waitSaved(page);
  const before = await profile(page);
  const customized = await page.locator(".bay .sprite-car").getAttribute("data-visual-key");
  expect(before.progression?.vehicles[0].style?.hood).toBe(1);
  await openGame(page, "/shop?tab=cars&id=" + id);
  await expect(page.locator(".nameplate small")).toContainText("Factory Stock");
  await expect(page.locator(".specs")).toContainText("KD6");
  await expect(page.locator(".specs")).not.toContainText("vs current");
  await expect(page.locator(".bay .sprite-car")).not.toHaveAttribute("data-visual-key", customized!);
  await expect(button(page, /^Buy/)).toHaveCount(0);
  await page.getByText("Owned · Drive").click();
  await expect(page.locator(".bay .sprite-car")).toHaveAttribute("data-visual-key", customized!);
  expect(await profile(page)).toEqual(before);
  await openGame(page, "/garage?tab=presets");
  await expect(button(page, "Overview")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Presets")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Tune", exact: true })).toBeVisible();
});

test("KB06 compares, buys, fits, removes and restores individual body parts", async({page})=>{
  test.setTimeout(120000);
  await buy(page,true);
  const before=await profile(page);
  await openGame(page,"/shop?tab=cosmetics");
  await button(page,"Body parts").click();
  const car=page.locator(".bay .sprite-car");
  const original=await car.getAttribute("data-visual-key");
  const category=page.getByLabel("Body category"), mount=page.getByLabel("Mount",{exact:true});
  await category.selectOption("hood");
  await button(page,"Twin vent").click();
  await expect(car).not.toHaveAttribute("data-visual-key", original!);
  await button(page,"Preview").click();
  await expect(car).toHaveAttribute("data-visual-key",original!);
  await button(page,"Current").click();
  for (const [width,height] of [[1280,720],[390,844],[844,390],[320,568],[568,320]]) {
    await page.setViewportSize({width,height});
    await expect(car).toBeInViewport();
    for(const loc of [category,mount,button(page,"Twin vent"),button(page,/^Buy/),button(page,"Restore appearance")])
      await expect(loc).toBeInViewport({ratio:1});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      document.documentElement.scrollHeight<=innerHeight+1)).toBe(true);
  }
  await button(page,"Cancel").click();
  expect(await profile(page)).toEqual(before);
  await button(page,"Twin vent").click();
  await button(page,/^Buy/).click();
  await button(page,/^Confirm/).click();
  await waitSaved(page);
  await button(page,"Install").click();
  await waitSaved(page);
  await category.selectOption("front");
  await button(page,"Removed").click();
  await button(page,"Remove").click();
  await waitSaved(page);
  await mount.selectOption("lip");
  await expect(page.locator(".body-info")).toContainText("Blocked by Front bumper");
  await button(page,"Street lip").click();
  await expect(button(page,"Install")).toBeDisabled();
  const bought=await profile(page);
  expect(bought.credits).toBe(before.credits-1080);
  expect(bought.progression?.vehicles[0].body).toEqual({hood:"twin",frontBumper:"removed"});
  await openGame(page,"/shop?tab=inventory&category=Body");
  await expect(button(page,"Twin vent")).toHaveAttribute("aria-pressed","true");
  await expect(button(page,"Installed")).toBeDisabled();
  await button(page,"Reset part").click();
  await waitSaved(page);
  expect((await profile(page)).progression?.vehicles[0].body).toMatchObject({hood:"stock",frontBumper:"removed"});
  page.once("dialog",dialog=>dialog.accept());
  await button(page,"Restore appearance").click();
  await waitSaved(page);
  const reset=await profile(page);
  expect(reset.credits).toBe(bought.credits);
  expect(reset.progression?.parts).toEqual(bought.progression?.parts);
  expect(reset.progression?.vehicles[0].body).toBeUndefined();
});
