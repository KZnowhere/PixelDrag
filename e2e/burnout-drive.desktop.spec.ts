import { test, expect } from "@playwright/test";
import { openGame, setupDriver, convertAWD, nav } from "./helpers";

for(const [layout,axle] of [["RWD","front"],["AWD","both"]]){
  test("burnout controls use "+layout+" preparation routing",async({page})=>{
    await setupDriver(page,layout==="AWD");await openGame(page,"/garage");
    if(layout==="AWD")await convertAWD(page);
    await nav(page,"/play?view=bench");
    const panel=page.getByRole("region",{name:"Burnout preparation"});
    await expect(panel.getByLabel("Burnout drivetrain")).toHaveText(layout);
    await expect(panel.getByLabel("Burnout brake axles")).toHaveText(axle);
    await panel.getByRole("button",{name:"Prepare burnout"}).click();
    await panel.getByRole("button",{name:"Start burnout"}).click();
    await page.getByRole("region",{name:"Driving controls"}).focus();
    await page.keyboard.down("Space");await page.keyboard.press("e");
    await expect(page.getByLabel("Powertrain readings")).toContainText("Gear 1");
    await page.keyboard.up("Space");
    await page.keyboard.down("w");await page.keyboard.down("s");
    try{
      if(layout!=="RWD")await expect.poll(async()=>Number(await panel.getByLabel("Burnout front torque").textContent())).toBeGreaterThan(0);
      else await expect(panel.getByLabel("Burnout front torque")).toHaveText("0.0");
      await expect.poll(async()=>Number(await panel.getByLabel("Burnout rear torque").textContent())).toBeGreaterThan(0);
    }finally{await page.keyboard.up("w");await page.keyboard.up("s");}
    await panel.getByRole("button",{name:"Finish burnout"}).click();
    await expect(panel.getByLabel("Burnout phase")).toHaveText("completed");
    const temp=await panel.getByLabel("Front tire temperature").textContent();
    await expect(panel.getByLabel("Front tire temperature")).toHaveText(temp!);
  });
}
