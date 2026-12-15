import {test,expect} from "@playwright/test";
import {openOwnedGame,nav} from "./helpers";

test("B05/B06 readiness, skip-to-stage controls and interruption",async({page})=>{
  await openOwnedGame(page,"/play?view=bench");
  const burn=page.getByRole("region",{name:"Burnout preparation"});
  const stage=page.getByRole("region",{name:"Staging and launch"});
  await expect(burn.getByLabel("front tire readiness")).toHaveText("cold");
  await expect(burn.getByLabel("front smoke intensity")).toHaveText("0");
  const begin=stage.getByRole("button",{name:"Begin staging"});
  await expect(begin).toBeDisabled();
  await burn.getByRole("button",{name:"Prepare burnout"}).click();
  await burn.getByRole("button",{name:"Skip burnout"}).click();
  await begin.click();
  await expect(stage.getByLabel("Staging phase")).toHaveText("approach");
  await stage.getByLabel("Enable practice two-step").check();
  await expect(stage.getByLabel("Launch limiter status")).toHaveText("armed");
  await expect(stage.getByRole("button",{name:"Release for practice"})).toBeDisabled();
  await nav(page,"/garage");
  await nav(page,"/play?view=bench");
  await expect(stage.getByLabel("Staging phase")).toHaveText("cancelled");
  await page.getByRole("button",{name:"Reset clock"}).click();
  await expect(stage.getByLabel("Staging phase")).toHaveText("idle");
});
