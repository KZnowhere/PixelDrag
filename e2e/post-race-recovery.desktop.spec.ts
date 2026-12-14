import {test,expect} from "@playwright/test";
import {createPlayerProfile} from "../src/game/domain/player";
import {makeSave} from "../src/game/application/save/schema";
import {defaultSettings} from "../src/game/application/settings";
import {defaultBindings} from "../src/game/application/input/bindings";
import {fixtureId,readProfiles,waitSaved} from "./helpers";
for(const [width,height] of [[320,568],[844,390],[1280,720]]){
  test("recovered claim stays reachable and settles once at "+width+"x"+height,async({page})=>{
    const now=new Date("2026-12-15T00:00:00.000Z");
    const player=createPlayerProfile(fixtureId,"Runoff Racer");
    const saved=makeSave({player:{...player,pendingRace:{playerId:fixtureId,outcome:"player",rules:{difficulty:1},
      pass:{id:"fl08-recovery",completedAt:now.toISOString(),vehicleId:"prototype-rwd",trackId:"professional",
      distanceId:"quarter",rtMs:100,etMs:12000,trapMps:60}}},settings:defaultSettings,bindings:defaultBindings},now);
    const snapshot={version:1,revision:1,legacyMigrated:true,profiles:[{id:fixtureId,current:saved,backup:null}]};
    await page.setViewportSize({width,height});
    await page.addInitScript(value=>{
      if(!localStorage.getItem("pixeldrag-profiles-v1"))
        localStorage.setItem("pixeldrag-profiles-v1",JSON.stringify(value));
    },snapshot);
    await page.goto("/");
    const recovery=page.getByRole("region",{name:"Pending race reward"});
    await expect(recovery).toBeVisible();
    await expect(recovery.getByRole("button",{name:"Claim reward"})).toBeEnabled();
    await recovery.getByRole("button",{name:"Claim reward"}).click();
    await expect(recovery).toHaveCount(0);await waitSaved(page);
    const first=await readProfiles(page);
    expect(first.profiles[0].current.progress.player.credits).toBeGreaterThan(player.credits);
    expect(first.profiles[0].current.progress.player.progression.raceHistory.filter(r=>r.id==="fl08-recovery")).toHaveLength(1);
    await page.reload();await expect(recovery).toHaveCount(0);await waitSaved(page);
    expect(await readProfiles(page)).toEqual(first);
  });
}
