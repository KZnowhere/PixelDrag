// Compose unscaled Chromium frames from e2e/wheels.catalog.spec.ts. No mock vehicles.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withWheelArt } from "./wheel-browser.mjs";

const folder = process.env.WHEEL_CAPTURE_DIR;
if (!folder) throw Error("Set WHEEL_CAPTURE_DIR to the output directory of the catalog-desktop wheel tests");
const sheets = {
  views: [
    ["portrait","PORTRAIT   /   RUN",24,48],
    ["burnout","LANDSCAPE   /   BURNOUT",438,48],
    ["landscape","LANDSCAPE   /   RUN",438,502],
  ],
  runoff: [
    ["staged","STAGED",24,48], ["finish","BEAM CROSSED   /   COASTING",892,48],
    ["braking","BRAKING   /   LOCKED RESULT",24,486], ["results","FINAL SLIP",892,486],
  ],
  shop: [
    ["shop-390","COSMETICS   /   WHEELS",24,48],
    ["shop-844","LANDSCAPE   /   PREVIEW",438,48],
    ["shop-568","SHORT DISPLAY",438,502],
  ],
  garage: [
    ["shop-1280","LIVE PREVIEW   /   TWIN SIX   /   CHAMPAGNE GOLD",24,48],
    ["garage","SAVED   /   FRONT 02 BLUE   /   REAR 05 BRONZE",24,816],
  ],
};
await withWheelArt("",async page=>{
  for (const [name,entries] of Object.entries(sheets)) {
    const data = entries.map(([file,label,x,y])=>({label,x,y,
      png:readFileSync(join(folder,file+".png")).toString("base64")}));
    const result = await page.evaluate(async entries=>{
      const frames = await Promise.all(entries.map(async frame=>{
        const image=new Image();
        image.src="data:image/png;base64,"+frame.png;
        await image.decode();
        return {...frame,image};
      }));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(...frames.map(f=>f.x+f.image.width))+24;
      canvas.height=Math.max(...frames.map(f=>f.y+f.image.height))+24;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#101827";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.imageSmoothingEnabled=false;
      ctx.font="bold 18px monospace";
      ctx.fillStyle="#83ebe1";
      for (const {x,y,label,image} of frames) {
        ctx.fillText(label,x,y-16);
        ctx.drawImage(image,x,y);
      }
      return canvas.toDataURL().split(",")[1];
    },data);
    writeFileSync("docs/wheels/"+name+".png",Buffer.from(result,"base64"));
    console.log("Composed",name);
  }
});
