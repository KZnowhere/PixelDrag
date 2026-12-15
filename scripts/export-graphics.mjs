import sharp from "sharp";
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { withWheelArt } from "./wheel-browser.mjs";
const dir="public/assets/hd/";
const files=await withWheelArt(`
  import {wheelCatalog,rimSelection} from "./src/game/domain/parts/wheels";
  import {rimSprite} from "./src/game/presentation/art/rims";
  import {workshop} from "./src/game/presentation/art/workshop";
  window.assets = () => {
    const assets={garage:workshop().toDataURL(),"garage-compact":workshop(false,true).toDataURL(),dealership:workshop(true).toDataURL()};
    for(const w of wheelCatalog)assets[w.id]=rimSprite(rimSelection(w.id),96).toDataURL();
    return assets;
  }
`,page=>page.evaluate(()=>window.assets()));
const check=process.argv.includes("--check");
if(!check)mkdirSync(dir,{recursive:true});
for(const [id,url] of Object.entries(files)){
  const file=dir+id+".png", source=Buffer.from(url.split(",")[1],"base64");
  const bytes=id.startsWith("wheel_") ? source : await sharp(source).png({palette:true,colours:256,dither:0,compressionLevel:9}).toBuffer();
  if(check){
    if(!readFileSync(file).equals(bytes))throw Error("Asset mismatch "+file);
  }else writeFileSync(file,bytes);
}
if(readdirSync(dir).length!==Object.keys(files).length)throw Error("Unexpected assets");
console.log((check?"Checked ":"Wrote ")+Object.keys(files).length+" HD assets");
