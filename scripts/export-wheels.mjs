// CHROMIUM_PATH=/usr/bin/chromium npm run export:wheels
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { withWheelArt } from "./wheel-browser.mjs";

const check = process.argv.includes("--check");
const files = await withWheelArt(`
  import { wheelCatalog, wheelFinishIds } from "./src/game/domain/parts/wheels";
  import { rimSprite } from "./src/game/presentation/art/rims";
  import { surface } from "./src/game/presentation/art/pixels";
  import { sizes, frames } from "./src/game/presentation/art/rims/raster";
  window.rims = {wheelCatalog, wheelFinishIds, rimSprite, surface, sizes, frames};
`, page => page.evaluate(() => {
  const {wheelCatalog, rimSprite, surface, sizes, frames} = window.rims;
  const files = {};
  function png(path, image) {
    const data = image.getContext("2d").getImageData(0,0,image.width,image.height).data;
    const alpha = new Set(data.filter((_,i)=> i%4 === 3));
    if (alpha.size !== 2 || !alpha.has(0) || !alpha.has(255)) throw Error("Invalid alpha: " + path);
    files["public/assets/wheels/" + path + ".png"] = image.toDataURL().split(",")[1];
  }

  const sheet = surface(1200,416);
  sheet.fillStyle="#0a101e"; sheet.fillRect(0,0,1200,416);
  sheet.textAlign="center";
  sheet.fillStyle="#83ebe1"; sheet.font="bold 18px monospace";
  sheet.fillText("PIXELDRAG   /   RIMS      •      DEFAULT FINISHES      /      128    64    19 PX    +    4× NATIVE",600,36);
  for (const [i,w] of wheelCatalog.entries()) {
    const rim = { id:w.id, finish:w.defaultFinish };
    const sprite = (size, frame = 0) => rimSprite(rim, size, frame);
    for (const [role,size] of Object.entries(sizes)) {
      const key = role === "thumbnail" ? w.thumbnail : w.sprites[role];
      png(key, sprite(size));
    }
    png(w.id + "/mask",rimSprite(rim, sizes.master, 0, true));
    const n = sizes.gameplay, atlas = surface(n*8,n*frames/8);
    for (let j=0;j<frames;j++) atlas.drawImage(sprite(n,j),j%8*n,Math.floor(j/8)*n);
    png(w.sprites.animation,atlas.canvas);
    const x = 100+200*i;
    sheet.fillStyle="#141e30"; sheet.fillRect(x-94,58,188,340);
    sheet.fillStyle="#e9f4ff"; sheet.font="bold 18px monospace";
    sheet.fillText("0"+(i+1)+"  /  "+(w.render.spokesPerGroup === 2 ? "TWIN SIX" : w.render.profile.toUpperCase()),x,87);
    sheet.drawImage(sprite(128),x-64,100);
    sheet.drawImage(sprite(64),x-32,238);
    sheet.drawImage(sprite(n),x-67,343);
    sheet.drawImage(sprite(n),x-26,315,4*n,4*n);
  }
  files["docs/wheels/default.png"] = sheet.canvas.toDataURL().split(",")[1];
  return files;
}));
for (const [path, encoded] of Object.entries(files)) {
  const bytes = Buffer.from(encoded,"base64");
  if (check) {
    if (!readFileSync(path).equals(bytes)) throw Error("Stale asset " + path);
  } else {
    mkdirSync(dirname(path), {recursive:true});
    writeFileSync(path,bytes);
  }
}
console.log(check ? "Verified" : "Exported", Object.keys(files).length, "PNG files");
