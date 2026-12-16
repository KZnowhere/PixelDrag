import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { strict as assert } from "node:assert";

const [baseURL,folder]=process.argv.slice(2);
if (!baseURL || !folder) throw Error("Supply built game URL and output path");
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page=await browser.newPage({baseURL,viewport:{width:1280,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error") errors.push(e.text());});
  page.on("response",r=>{if(r.status()>=400) errors.push([r.status(),r.url().split("?")[0]]);});
  page.setDefaultTimeout(10000);
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const save=()=>page.locator(".save-banner").filter({hasText:/Local save up to date|บันทึกข้อมูลล่าสุดแล้ว/}).waitFor({state:"attached"});
  await page.goto("/profile");
  await page.getByLabel("Player name",{exact:true}).fill("Body QA");
  await click("Create player profile");
  await page.locator(".player-id").waitFor();await save();
  await page.goto("/shop?tab=cars");
  await click(/^Buy/);await click(/^Confirm/);
  await page.getByText("Owned · Drive").click();await save();
  await page.goto("/shop?tab=cosmetics&category=Body");
  await click("Removed");await click("Remove");await save();
  await page.getByLabel("Body category").selectOption("hood");
  await click("Twin vent");
  async function snap(id,width,height) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(280);
    await page.screenshot({path:folder+"/"+id+".png"});
    console.log(id,await page.locator(".body-panel").evaluate(el=>[el.clientHeight,el.scrollHeight]));
  }
  for(const [id,w,h] of [["desktop",1280,720],["portrait",390,844],["landscape",844,390],["small",320,568],["short",568,320]]) await snap(id,w,h);
  await page.evaluate(()=>{
    const key="pixeldrag-profiles-v1", data=JSON.parse(localStorage.getItem(key));
    data.profiles[0].current.progress.settings.language="th";
    localStorage.setItem(key,JSON.stringify(data));
  });
  await page.reload();
  await page.locator(".body-panel").waitFor();
  await page.locator(".body-selects select").first().selectOption("cabin");
  await page.locator(".body-grid button").nth(2).click();
  await page.getByRole("button",{name:"คาร์บอนเงา",exact:true}).waitFor();
  await snap("thai",390,844);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
