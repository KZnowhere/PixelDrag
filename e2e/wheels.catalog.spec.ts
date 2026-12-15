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
