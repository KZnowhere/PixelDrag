import { test, expect, type Page } from "@playwright/test";
import { createProfile, openGame, readProfiles, waitSaved } from "./helpers";
import type { PlayerProfile } from "../src/game/domain/player";

const btn = (page: Page, name: string | RegExp) => page.getByRole("button",{name,exact:true});
const profile = async (page: Page) => (await readProfiles(page)).profiles[0].current.progress.player as PlayerProfile;
const shop = "/shop?tab=cosmetics";
async function start(page: Page) {
  await openGame(page);
  await createProfile(page,"Wheel Driver");
  await openGame(page,"/shop?tab=cars");
  await btn(page,/^Buy/).click();
  await btn(page,/^Confirm/).click();
  await page.getByText("Owned · Drive").click();
  await expect(page.locator(".sprite-car")).toBeVisible();
  await openGame(page,shop);
  await btn(page,"Wheels").click();
}
async function capture(page:Page,name:string) {
  const dir = process.env.WHEEL_CAPTURE_DIR;
  if (dir && test.info().project.name === "catalog-desktop") {
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(250);
    await page.screenshot({ path:dir+"/"+name+".png" });
  }
}
test("wheel preview, purchase, separate axles, reload, garage, race and reset",async({page})=>{
  test.setTimeout(90000);
  await start(page);
  const before=await profile(page);
  const sprite=page.locator(".sprite-car");
  await btn(page,"Front").click();
  await btn(page,"Wheel 02").click();
  await btn(page,"Metallic Blue").click();
  await btn(page,"Enlarge rim").click();
  await expect(sprite).toHaveAttribute("data-visual-key",/wheel_02.*metallic-blue/);
  await btn(page,"Preview").click();
  await expect(sprite).not.toHaveAttribute("data-visual-key",/wheel_02/);
  await btn(page,"Current").click();
  await btn(page,/^Buy/).click();
  await btn(page,"Close").click();
  expect(await profile(page)).toEqual(before);
  await btn(page,/^Buy/).click();
  await btn(page,/^Confirm/).click();
  await btn(page,"Equip").click();
  await waitSaved(page);
  await btn(page,"Rear").click();
  await btn(page,"Wheel 05").click();
  await btn(page,"Bronze").click();
  await btn(page,/^Buy/).click();
  await btn(page,/^Confirm/).click();
  await btn(page,"Equip").click();
  await waitSaved(page);
  await page.reload();
  await expect(btn(page,"Wheels")).toBeVisible();
  const player=await profile(page);
  expect(player.credits).toBe(before.credits-600);
  expect(player.progression!.vehicles[0].rims).toMatchObject({
    front:{id:"wheel_02",finish:"metallic-blue",size:"plus"},rear:{id:"wheel_05",finish:"bronze"},
  });
  await openGame(page,"/garage?tab=appearance");
  await expect(sprite).toHaveAttribute("data-visual-key",/wheel_02.*wheel_05/);
  await capture(page,"garage");
  await page.getByRole("link",{name:"Wheels",exact:true}).click();
  await btn(page,"Rear").click();
  await btn(page,"Wheel 05").click();
  await expect(btn(page,/^Buy/)).toHaveCount(0);
  await openGame(page,"/play");
  const canvas=page.locator("canvas[data-player-visual-key]");
  await expect(canvas).toHaveAttribute("data-player-visual-key",/wheel_02.*wheel_05/);
  await capture(page,"stage");
  await openGame(page, "/shop?tab=inventory");
  await btn(page,"Wheels").click();
  await btn(page,"Wheel 02").click();
  await btn(page,"Metallic Red").click();
  await btn(page,"Both").click();
  await btn(page,"Equip").click();
  await waitSaved(page);
  const both=(await profile(page)).progression!.vehicles[0].rims!;
  expect(both.front).toEqual(both.rear);
  expect(both.front?.finish).toBe("metallic-red");
  await btn(page,"Reset to stock").click();
  await waitSaved(page);
  await page.reload();
  await expect(btn(page,"Wheels")).toBeVisible();
  const after=await profile(page);
  expect(after.credits).toBe(player.credits);
  expect(after.progression!.vehicles[0].rims).toBeUndefined();
  expect(after.progression!.parts).toEqual(player.progression!.parts);
});
test("keeps the wheel controls and the vehicle in view",async({page})=>{
  test.setTimeout(90000);
  await start(page);
  await btn(page,"Wheel 05").click();
  await btn(page,"Champagne Gold").click();
  for (const [width,height] of [[1280,720],[390,844],[844,390],[320,568],[568,320],[768,1024],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await capture(page,"shop-"+width);
    for (const name of ["Wheel 06","Racing Silver","Both","Enlarge rim",/^Buy/])
      await expect.soft(btn(page,name)).toBeInViewport({ratio:1,timeout:1000});
    expect.soft(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      document.documentElement.scrollHeight<=innerHeight+1),width+"px").toBe(true);
    await expect.soft(page.locator(".bay")).toBeInViewport({ratio:1,timeout:1000});
  }
});

test("equipped rims stay on the D300 through burnout, staging, both cameras and runoff",async({page,browserName})=>{
  // Under software WebKit the high-DPI race draws every virtual frame in both orientations.
  // Only the runner wall time varies. Keep the same simulation windows and braking checks.
  test.setTimeout(browserName === "webkit" ? 420000 : 150000);
  await start(page);
  await btn(page,"Wheel 05").click();
  await btn(page,"Racing Silver").click();
  await btn(page,/^Buy/).click();
  await btn(page,/^Confirm/).click();
  await btn(page,"Equip").click();
  await waitSaved(page);
  const saved=(await profile(page)).progression!.vehicles[0].rims;
  expect(saved?.front?.id).toBe("wheel_05");
  expect(saved?.rear).toEqual(saved?.front);
  await openGame(page,"/shop?tab=cosmetics&category=Body");
  await btn(page,"Removed").click();
  await btn(page,"Remove").click();
  await waitSaved(page);
  await page.getByLabel("Body category").selectOption("hood");
  await btn(page,"OEM carbon").click();
  await btn(page,"Install").click();
  await waitSaved(page);
  await openGame(page,"/garage");
  const key=await page.locator(".bay .sprite-car").getAttribute("data-visual-key");
  expect(key).toContain("frontBumper=removed");
  expect(key).toContain("hood=carbon");
  await btn(page,"Specs").click();
  await expect(page.locator(".body-mini .sprite-car")).toHaveAttribute("data-visual-key",key!);
  await openGame(page,"/garage?tab=tune");
  await expect(page.locator(".dyno .sprite-car")).toHaveAttribute("data-visual-key",key!);
  await btn(page,"Dyno").click();
  await expect(page.locator(".dyno-read .sprite-car")).toHaveAttribute("data-visual-key",key!);
  await page.goto("about:blank");
  await page.clock.install({ time:new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  await page.setViewportSize({width:844,height:390});
  await openGame(page,"/play");
  const car=page.locator("canvas[data-player-visual-key]");
  const view=async(name:string)=>{
    await expect(car).toHaveAttribute("data-player-visual-key",/wheel_05.*wheel_05/);
    await expect(car).toHaveAttribute("data-player-visual-key",key!);
    await capture(page,name);
  };
  await btn(page,"Race · Solo").click();
  await btn(page,"Burnout").click();
  await page.keyboard.down("w");
  await page.clock.runFor(1450);
  await expect(page.locator(".signal")).toContainText("SPIN");
  await view("burnout");
  await page.keyboard.up("w");
  for(let i=0; i<10 && !await btn(page,"Finish").count(); i++) await page.clock.runFor(500);
  await btn(page,"Finish").click();
  await btn(page,"Stage").click();
  const tree=btn(page,"Start tree");
  for(let i=0; i<20 && !await tree.count(); i++) await page.clock.runFor(1000);
  await expect(tree).toBeEnabled();
  await view("staged");
  await tree.click();
  await page.clock.runFor(2112);
  await expect(page.locator(".signal")).toContainText("GO");
  await page.keyboard.down("w");
  await page.clock.runFor(2500);
  await view("landscape");
  await page.setViewportSize({width:390,height:844});
  await page.clock.runFor(400);
  await view("portrait");
  await page.setViewportSize({width:844,height:390});
  await page.keyboard.up("w");
  await page.keyboard.down("w");
  for(let i=0; i<55 && !await page.locator(".run-summary").count(); i++) await page.clock.runFor(500);
  await expect(page.locator(".run-summary")).toBeVisible();
  await view("finish");
  await page.clock.runFor(850);
  await expect(page.locator(".run-summary-phase")).toHaveText("Braking");
  await view("braking");
  await page.keyboard.up("w");
  for(let i=0; i<30 && !await page.locator(".slip").count(); i++) await page.clock.runFor(1000);
  await expect(page.locator(".slip")).toContainText("Trap");
  await expect(page.locator(".slip .sprite-car")).toHaveAttribute("data-visual-key",key!);
  await capture(page,"results");
  await waitSaved(page);
  const player=await profile(page);
  expect(player.progression!.raceHistory[0].distanceId).toBe("quarter");
  expect(player.progression!.vehicles[0].rims).toEqual(saved);
  expect(player.progression!.vehicles[0].body).toEqual({frontBumper:"removed",hood:"carbon"});
});

test("uses neutral Thai labels for designs, finishes and axle controls",async({page})=>{
  await start(page);
  await openGame(page,"/settings");
  await page.getByLabel("Settings category").selectOption("General");
  await page.getByLabel("Language",{exact:true}).selectOption("th");
  await waitSaved(page);
  await openGame(page,shop);
  await btn(page,"ล้อแต่ง").click();
  await btn(page,"ล้อ 06").click();
  await btn(page,"หน้า").click();
  await btn(page,"เงินไทเทเนียม").click();
  await expect(page.locator(".sprite-car")).toHaveAttribute("data-visual-key",/wheel_06.*titanium-silver/);
  await expect(btn(page,"คืนล้อเดิม")).toBeDisabled();
  await expect(btn(page,/^ซื้อ/)).toBeInViewport({ratio:1});
});
