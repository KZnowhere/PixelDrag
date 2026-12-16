// Exercise the production editor with one disposable local profile. Capture the
// rendered vehicle and the game's own current/preview captions for every state.
import { chromium } from "@playwright/test";
import { buildSync } from "esbuild";
import { mkdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import sharp from "sharp";

const [baseURL,dir,individual]=process.argv.slice(2);
if(!baseURL || !dir) throw Error("Supply URL, sheet folder and optionally a full screenshot folder");
mkdirSync(dir,{recursive:true});
if(individual) mkdirSync(individual,{recursive:true});
const source=buildSync({entryPoints:["src/game/domain/body/catalog.ts"],write:false,bundle:true,platform:"node",format:"esm"});
const {bodyCatalog}=await import("data:text/javascript;base64,"+Buffer.from(source.outputFiles[0].contents).toString("base64"));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page=await browser.newPage({baseURL,viewport:{width:1000,height:500},reducedMotion:"reduce"});
  const errors=[];
  page.setDefaultTimeout(15000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error") errors.push(e.text());});
  page.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url().split("?")[0]]);});
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const save=()=>page.getByText("Local save up to date",{exact:true}).waitFor({state:"attached"});
  await page.goto("/profile");
  await page.getByLabel("Player name",{exact:true}).fill("Parts Gallery");
  await click("Create player profile");await page.locator(".player-id").waitFor();await save();
  await page.goto("/shop?tab=cars");
  await click(/^Buy/);await click(/^Confirm/);
  await page.getByText("Owned · Drive").click();await save();
  await page.goto("/shop?tab=cosmetics&category=Body");
  const bay=page.locator(".body-shop .bay");
  await bay.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const size=await bay.boundingBox();
  const w=512,h=Math.round(w*size.height/size.width);
  const player=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("pixeldrag-profiles-v1")).profiles[0].current.progress.player);
  const before=await player();
  const keys=new Set();
  let group="",slot="",sheet=0;
  const crops=[];
  for(const item of bodyCatalog) {
    if(group!==item.render.section) {
      group=item.render.section;
      await page.getByLabel("Body category").selectOption(group);
    }
    if(slot!==item.slot) {
      slot=item.slot;
      await page.getByLabel("Mount",{exact:true}).selectOption(slot);
    }
    const card=page.locator(".body-grid").getByRole("button",{name:item.label[0],exact:true});
    await card.click();
    assert.equal(await card.getAttribute("aria-pressed"),"true");
    assert.equal(await bay.locator(".rim-legend b").last().textContent(),item.label[0]);
    assert((await page.locator(".body-info").innerText()).includes(item.label[0]));
    const key=await bay.locator(".sprite-car").getAttribute("data-visual-key");
    assert(key,item.id);
    keys.add(key);
    const buffer=await page.screenshot({animations:"disabled",...(individual?{path:individual+"/"+item.id+".png"}:{})});
    const image=await sharp(buffer).extract({left:Math.round(size.x),top:Math.round(size.y),width:Math.floor(size.width),height:Math.floor(size.height)})
      .resize(w,h,{fit:"fill",kernel:"nearest"}).png().toBuffer();
    crops.push({input:image,left:(crops.length%4)*w,top:Math.floor(crops.length/4)*h});
    if(crops.length===32 || item===bodyCatalog.at(-1)) {
      sheet++;
      await sharp({create:{width:w*4,height:Math.ceil(crops.length/4)*h,channels:3,background:"#0c1526"}})
        .composite(crops).webp({quality:91}).toFile(dir+"/sheet-"+sheet+".webp");
      console.log("Saved sheet",sheet,"at",item.id);
      crops.length=0;
    }
  }
  assert(keys.size>=130,`Only ${keys.size} distinct appearance keys`);
  assert.deepEqual(await player(),before);
  assert.deepEqual(errors,[]);
  console.log(`176 editor selections, ${keys.size} distinct appearance keys, unchanged saved player, no HTTP, page or console errors`);
} finally { await browser.close(); }
