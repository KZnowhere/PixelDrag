// Run against a locally built game or the authorized final preview, using a disposable browser profile.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [baseURL,folder] = process.argv.slice(2);
if (!folder || !baseURL) throw Error("Supply the game URL and an output folder");
mkdirSync(folder,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--enable-precise-memory-info"]});
const page = await browser.newPage({baseURL, viewport:{width:1280,height:720}});
page.setDefaultTimeout(15000);
const errors=[], metrics={};
page.on("pageerror",e=>errors.push(e.message));
page.on("console",e=>{ if(e.type()==="error") errors.push([e.location().url.split("?")[0],e.text().slice(0,200)]); });
page.on("response",r=>{ if(r.status()>=400) errors.push([r.url().split("?")[0],r.status()]); });
page.on("requestfailed",r=>{if(!r.failure()?.errorText.includes("ABORTED")) errors.push([r.url().slice(0,120),r.failure()?.errorText]);});
const button=name=>page.getByRole("button",{name,exact:true});
const click=name=>button(name).click();
const visit=async path=>{
  const response=await page.goto(path);
  if(!response.ok()) throw Error("HTTP "+response.status());
  await page.locator(".app-header").waitFor({state:"attached"});
};
async function snap(name) {
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(240);
  await page.screenshot({path:join(folder,name+".png")});
  const over=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1 || document.documentElement.scrollHeight>innerHeight+1);
  if(over) errors.push("Document overflow "+name);
}
const save=()=>page.getByText("Local save up to date",{exact:true}).waitFor({state:"attached"});
try {
  await visit("/");
  await snap("menu");
  await click("Open game menu");
  await page.locator('.menu-dialog a[href="/profile"]').click();
  await page.getByLabel("Player name",{exact:true}).fill("Art Review");
  await click("Create player profile");
  await page.locator(".player-id").waitFor();
  await save();
  await visit("/shop?tab=cars");
  await page.locator(".sprite-car").waitFor();
  await snap("dealer");
  await click(/^Buy/);
  await click(/^Confirm/);
  await page.getByText("Owned · Drive").click();
  await click("Appearance");
  await snap("garage");
  metrics.garageMs=await page.evaluate(async()=>{
    const times=[];
    for (const option of document.querySelectorAll(".swatches button")){
      const start=performance.now();
      option.click();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      times.push(performance.now()-start);
    }
    return times.sort((a,b)=>a-b)[Math.floor(times.length/2)];
  });
  await click("Ocean");
  await click("Apply");
  await save();
  await page.getByRole("link",{name:"Body parts",exact:true}).click();
  for (const [section,slot,label] of [["front","frontBumper","Drag open"],["front","lip","Extended drag splitter"],
    ["rear","rearBumper","Minimal drag"],["side","skirts","Extended drag"]]) {
    await page.getByLabel("Body category").selectOption(section);
    await page.getByLabel("Mount",{exact:true}).selectOption(slot);
    await click(label);
    await click("Install");
    await save();
  }
  await visit("/garage?tab=appearance");
  await snap("kit");
  await page.getByRole("link",{name:"Wheels",exact:true}).click();
  await click("Wheel 05");
  await click("Champagne Gold");
  await snap("wheels");
  await click(/^Buy/);
  await click(/^Confirm/);
  await click("Equip");
  await save();
  await visit("/play");
  await page.waitForSelector("canvas[data-player-visual-key*='wheel_05']");
  await click("Race · Solo");
  await snap("track");
  await click("Burnout");
  await page.keyboard.down("w");
  await page.waitForTimeout(600);
  await snap("smoke");
  await page.keyboard.up("w");
  await click("Finish");
  await click("Stage");
  await click("Start tree");
  await page.locator(".signal").filter({hasText:"GO"}).waitFor();
  await page.keyboard.down("w");
  Object.assign(metrics,await page.evaluate(async()=>{
    const canvas=document.querySelector(".game-host canvas"), times=[];
    const observer=new MutationObserver(()=>times.push(performance.now()));
    observer.observe(canvas,{attributes:true,attributeFilter:["data-tick"]});
    await new Promise(resolve=>setTimeout(resolve,3200));
    observer.disconnect();
    if(times.length<3) throw Error("No race paints");
    const intervals=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b);
    const frameMs=(times.at(-1)-times[0])/(times.length-1);
    return {fps:1000/frameMs,frameMs,p95Ms:intervals[Math.floor(intervals.length*.95)],
      heapMiB:performance.memory?.usedJSHeapSize/1048576,
      resourceMs:Math.max(...performance.getEntriesByType("resource").filter(x=>/\.(js|woff2|png)(\?|$)/.test(x.name)).map(x=>x.responseEnd))};
  }));
  for(const [name,width,height] of [["desktop",1280,720],["portrait",390,844],["landscape",844,390]]){
    await page.setViewportSize({width,height});
    await page.keyboard.up("w"); await page.keyboard.down("w");
    await snap(name);
  }
  await page.keyboard.up("w");
  if(errors.length)throw Error("Browser errors");
} finally {
  console.log(JSON.stringify({metrics,errors}));
  writeFileSync(join(folder,"metrics.json"),JSON.stringify({metrics,errors},null,2)+"\n");
  await browser.close();
}
