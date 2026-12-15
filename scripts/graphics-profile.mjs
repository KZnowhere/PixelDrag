// Real-time runs through the visible game, with no harness controlling its clock.
// Isolate this process from build jobs and other browser tests for comparisons.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const [baseURL,output]=process.argv.slice(2);
if(!baseURL||!output)throw Error("Supply URL and output JSON");
const results=[];
for(const [width,height,dpr,detail,limit] of [
  [1280,720,1,"standard",60],[390,844,2,"standard",60],[844,390,2,"simple",30],
]) {
  // Each viewport starts with a cold browser, including its compositor.
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--enable-precise-memory-info"]});
  try {
    const page=await browser.newPage({baseURL,viewport:{width,height},deviceScaleFactor:dpr,hasTouch:dpr>1});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
    page.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url().split("?")[0]]);});
    const click=name=>page.getByRole("button",{name,exact:true}).click();
    const save=()=>page.getByText("Local save up to date",{exact:true}).waitFor({state:"attached"});
    const open=async url=>{
      await page.goto(url);
      await page.locator(".app-header").waitFor({state:"attached"});
    };
    await open("/profile");
    await page.getByLabel("Player name",{exact:true}).fill("Graphics QA");
    await click("Create player profile");
    await page.locator(".player-id").waitFor();await save();
    await open("/shop?tab=cars");
    await click(/^Buy/);await click(/^Confirm/);
    await page.getByText("Owned · Drive").waitFor();await save();
    if(limit!==60) {
      await open("/settings");
      await page.getByLabel("Settings category").selectOption("Display");
      await page.getByLabel("Graphics detail").selectOption(detail);
      await page.getByLabel("FPS limit").selectOption(String(limit));await save();
    }
    await open("/play");
    await page.waitForSelector(".game-host canvas[data-player-visual-key]");
    const settings = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("pixeldrag-profiles-v1")).profiles[0].current.progress.settings);
    if (settings.fpsLimit !== limit || settings.graphics !== detail) throw Error("Unexpected saved display mode");
    await click("Race · Solo");
    await click("Skip burnout");
    await page.getByRole("button",{name:"Start tree", exact:true}).waitFor();
    // Allow the page and staging HUD to settle before starting the timed tree.
    await page.waitForTimeout(600);
    await click("Start tree");
    await page.locator(".signal.green").filter({hasText:"GO"}).waitFor({timeout:8000}).catch(async error => {
      console.error(width, height, await page.locator("main").innerText());
      throw error;
    });
    // Let the green phase settle, then sample only after a confirmed launch.
    await page.waitForTimeout(180);
    await page.keyboard.down("w");
    await page.locator(".signal.launched").waitFor({timeout: 5000});
    const metrics=await page.evaluate(async()=>{
      const el=document.querySelector(".game-host canvas"), intervals=[], stamps=[];
      const obs=new MutationObserver(()=>stamps.push(performance.now()));
      obs.observe(el,{attributes:true,attributeFilter:["data-tick"]});
      await new Promise(resolve=>setTimeout(resolve,4200));obs.disconnect();
      for(let i=1;i<stamps.length;i++)intervals.push(stamps[i]-stamps[i-1]);
      if(intervals.length<5)throw Error("No timed frames");
      const elapsed = parseFloat(document.querySelector(".ribbon > span:last-child")?.textContent ?? "");
      if (!el.isConnected || !el.clientWidth || !el.clientHeight || !(elapsed > 2) ||
          !document.querySelector(".signal.launched")) throw Error("Incomplete active driving sample "+ JSON.stringify({elapsed, connected: el.isConnected, width: el.clientWidth, height: el.clientHeight, status: document.querySelector("main")?.innerText.slice(0,420), frames: stamps.length}));
      const meanMs=(stamps.at(-1)-stamps[0])/intervals.length;
      intervals.sort((a,b)=>a-b);
      return {elapsed,paints:stamps.length,meanMs,fps:1000/meanMs,p95Ms:intervals[Math.floor(intervals.length*.95)],
        heapMiB:performance.memory.usedJSHeapSize/(1024**2),
        css:[el.clientWidth,el.clientHeight],backing:[el.width,el.height],
        backingBytes:el.width*el.height*4,
        resourceEndMs:Math.max(...performance.getEntriesByType("resource").map(e=>e.responseEnd))};
    });
    await page.keyboard.up("w");
    if(errors.length)throw Error(JSON.stringify(errors));
    if(metrics.fps > limit + 2)throw Error("Exceeded "+limit+" fps cap with "+metrics.fps+" paints/s");
    if(dpr>1 && metrics.backing[0]<=metrics.css[0])throw Error("Low DPI backing on high DPI device");
    results.push({width,height,dpr,detail,limit,...metrics});
    console.log(JSON.stringify(results.at(-1)));
  } finally {
    await browser.close();
  }
}
writeFileSync(output,JSON.stringify(results,null,2)+"\n");
