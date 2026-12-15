import {test,expect} from "@playwright/test";
import {openGame,setupDriver} from "./helpers";

test("AI07 actual browser head-to-head quarter-mile through comparative results",async({page})=>{
  test.setTimeout(120_000);
  // Control browser time only. All game state, physics and input use the production UI/runtime.
  await setupDriver(page);
  await page.goto("about:blank");
  await page.clock.install({time:new Date("2026-01-01T00:00:00Z")});
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  await openGame(page,"/play?view=bench");
  const hud=page.getByRole("region",{name:"Racing HUD",exact:true});
  const controls=page.getByRole("region",{name:"Driving controls",exact:true});
  const staging=page.getByRole("region",{name:"Staging and launch",exact:true});
  const tree=page.getByRole("region",{name:"Christmas tree timing",exact:true});
  const results=page.getByRole("region",{name:"Race results",exact:true});
  const key=new Set<string>();
  const hold=async(wanted:string[])=>{
    for(const k of [...key])if(!wanted.includes(k)){await page.keyboard.up(k);key.delete(k);}
    for(const k of wanted)if(!key.has(k)){await page.keyboard.down(k);key.add(k);}
  };
  const advance=(ms:number)=>page.clock.runFor(ms);
  const opponent=page.getByRole("region",{name:"AI opponent",exact:true});
  await opponent.getByLabel("Opponent archetype",{exact:true}).selectOption("diesel-truck");
  await opponent.getByRole("button",{name:"Select AI opponent",exact:true}).click();
  await expect(opponent.getByRole("img",{name:"Two lane race progress"})).toBeVisible();
  await tree.getByLabel("Tree mode",{exact:true}).selectOption("pro");
  await tree.getByLabel("Launch purpose",{exact:true}).selectOption("race");
  await page.getByRole("button",{name:"Prepare burnout",exact:true}).click();
  await page.getByRole("button",{name:"Skip burnout",exact:true}).click();
  await staging.getByRole("button",{name:"Begin staging",exact:true}).click();
  await controls.focus();await hold(["Space","e"]);await advance(34);await hold(["Space"]);await advance(1000);
  await expect(hud.getByLabel("HUD gear",{exact:true})).toHaveText("1");
  const ready=staging.getByRole("button",{name:"Ready for launch",exact:true});
  for(let i=0;i<750&&!(await ready.isEnabled());i++){
    const offset=Number(await staging.getByLabel("Staging travel",{exact:true}).textContent());
    const speed=Number(await hud.getByLabel("HUD speed",{exact:true}).textContent())/3.6;
    await hold(offset>=.64||speed>.35?["Space","s"]:["w"]);
    await advance(34);
    if(await staging.getByLabel("Staging phase",{exact:true}).textContent()==="cancelled")break;
  }
  await expect(ready).toBeEnabled();
  await hold([]);
  await staging.getByRole("checkbox",{name:"Enable practice two-step"}).check();
  await ready.click();await controls.focus();
  await hold(["Space","s","w"]);await advance(1500);
  const start=controls.getByRole("button",{name:"Start selected tree (Pro · race)",exact:true});
  for(let i=0;i<100&&!(await start.isEnabled());i++)await advance(100);
  await expect(start).toBeEnabled();
  await start.click();await controls.focus();
  // If clicking moved focus, reassert held commands via actual key events.
  await hold([]);await hold(["Space","s","w"]);
  // A virtual frame can end up to 16 ms short of the requested wall time.
  // Verify both sides of the 54-tick Pro cutoff, including its exact tick.
  const ticks=tree.getByLabel("Tree ticks",{exact:true});
  await advance(868);
  await expect(tree.getByLabel("Tree phase",{exact:true})).toHaveText("countdown");
  for(let frame=0;frame<5&&Number(await ticks.textContent())<54;frame++)await advance(16);
  await expect(ticks).toHaveText("54");
  await expect(tree.getByLabel("Tree phase",{exact:true})).toHaveText("green");
  await hold(["w"]);
  for(let i=0;i<1800;i++){
    const phase=await hud.getByLabel("HUD race state",{exact:true}).textContent();
    if(await opponent.getByLabel("AI match phase").textContent()==="complete")break;
    const rpm=Number(await hud.getByLabel("HUD RPM",{exact:true}).textContent());
    const gear=Number(await hud.getByLabel("HUD gear",{exact:true}).textContent());
    if(phase==="racing"&&gear>0&&gear<6&&rpm>=3800){
      await hold(["Space","e"]);await advance(34);await hold(["Space"]);await advance(300);await hold(["w"]);
    }else await advance(100);
  }
  await hold([]);
  await expect(hud.getByLabel("HUD race state",{exact:true})).toHaveText("finished");
  await expect(opponent.getByLabel("AI race phase")).toHaveText("finished");
  await expect(opponent.getByLabel("AI match result")).toHaveText(/^(player|opponent|tie)$/);
  await expect(opponent.getByRole("table",{name:"Comparative race results"}).getByRole("row")).toHaveCount(3);
  await expect(results.getByRole("heading",{name:"Race results",exact:true})).toBeVisible();
  await expect(results.getByLabel("Result elapsed time",{exact:true})).toHaveText(/^\d+\.\d{3} s$/);
  await expect(results.getByRole("table",{name:"Result checkpoint splits",exact:true}).getByRole("row")).toHaveCount(6);
  const selector=results.getByLabel("Race telemetry channel",{exact:true});
  await expect(selector.locator("option")).toHaveCount(17);
  await selector.selectOption("rpm");
  await expect(results.getByRole("img",{name:"RPM versus elapsed time",exact:true})).toBeVisible();
  const sample=results.getByLabel("Inspect telemetry sample",{exact:true});
  await sample.fill("0");
  await expect(results.getByLabel("Telemetry sample reading",{exact:true})).toContainText("RPM:");
  await selector.selectOption("gear");
  await expect(results.getByRole("img",{name:"Gear versus elapsed time",exact:true})).toBeVisible();
  await results.getByRole("button",{name:"Prepare another run",exact:true}).click();
  await expect(results).toHaveCount(0);
  await expect(opponent.getByLabel("AI match phase")).toHaveCount(0);
  await expect(hud.getByLabel("HUD race state",{exact:true})).toHaveText("idle");
});
