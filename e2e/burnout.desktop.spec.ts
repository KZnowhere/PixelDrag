import { test, expect } from "@playwright/test";
import { openOwnedGame, nav } from "./helpers";

test("B01 prepare, skip, finish and navigation cancellation", async ({page}) => {
  await openOwnedGame(page,"/play?view=bench");
  const panel = page.getByRole("region",{name:"Burnout preparation"});
  const phase = panel.getByLabel("Burnout phase");
  const button = (name: string) => panel.getByRole("button",{name,exact:true});
  const reset = page.getByRole("button",{name:"Reset clock"});
  await expect(phase).toHaveText("idle");
  await expect(button("Start burnout")).toBeDisabled();
  await button("Prepare burnout").click();
  await expect(phase).toHaveText("ready");
  await button("Skip burnout").click();
  await expect(phase).toHaveText("skipped");
  await expect(panel.getByLabel("Burnout duration")).toHaveText("0.00");
  await reset.click();
  await button("Prepare burnout").click();
  await button("Start burnout").click();
  await expect(phase).toHaveText("active");
  await page.keyboard.down("w");
  try { await expect.poll(async()=>Number(await page.getByLabel("Engine RPM").textContent())).toBeGreaterThan(1800); }
  finally {await page.keyboard.up("w");}
  await button("Finish burnout").click();
  await expect(phase).toHaveText("completed");
  const duration = await panel.getByLabel("Burnout duration").textContent();
  expect(Number(duration)).toBeGreaterThan(0);
  await expect(page.getByRole("button",{name:"Start clock"})).toBeDisabled();
  await expect(page.getByRole("region",{name:"Game runtime diagnostics"})).toContainText("Status: paused");
  await reset.click();
  await button("Prepare burnout").click();
  await button("Start burnout").click();
  await nav(page,"/garage");
  await nav(page,"/play?view=bench");
  await expect(phase).toHaveText("cancelled");
});
