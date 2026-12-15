import { writeFileSync } from "node:fs";
import { withWheelArt } from "./wheel-browser.mjs";

const result = await withWheelArt(`
  import { wheelCatalog, wheelFinishIds, rimSelection } from "./src/game/domain/parts/wheels";
  import { rimSprite } from "./src/game/presentation/art/rims";
  import { axleWheel, showcase } from "./src/game/presentation/art/car.ts";
  import { manifests } from "./src/game/presentation/art/manifest";
  import { surface } from "./src/game/presentation/art/pixels";
  window.tools = {wheelCatalog,wheelFinishIds,rimSelection,rimSprite,axleWheel,showcase,manifests,surface};
`, page => page.evaluate(() => {
  const { wheelCatalog, wheelFinishIds, rimSelection, rimSprite, axleWheel, showcase, manifests, surface } = window.tools;
  const files = {};
  const panel = (width,height,title) => {
    const ctx=surface(width,height);
    ctx.fillStyle="#101827"; ctx.fillRect(0,0,width,height);
    ctx.font="bold 20px monospace"; ctx.fillStyle="#86eee2";
    ctx.fillText("PIXELDRAG    /    "+title,24,35);
    ctx.fillStyle="#d1dced"; ctx.font="bold 15px monospace";
    return ctx;
  };
  const save = (id,ctx) => { files[id]=ctx.canvas.toDataURL().split(",")[1]; };
  const pickup = Object.values(manifests).find(m=>m.pickup);
  const legacy = manifests["prototype-rwd"];
  const cars = panel(1300,880,"D300    +    LEGACY RWD FIXTURE     /     DEFAULT FINISHES");
  const motion = panel(1090,820,"D300    /    STILL     +     AXLE FRAME SAMPLES");
  const silver = panel(1200,385,"RACING SILVER     /     128    64    19 PX   +   4× NATIVE");
  const colors = panel(1090,880,"FINISH MATRIX    /    FIXED BRAKE HARDWARE");
  for (const [i,w] of wheelCatalog.entries()) {
    const rim=rimSelection(w.id), look={rims:{front:rim,rear:rim},paint:i%6};
    const x=100+i*200;
    silver.fillText("0"+(i+1),x-10,68);
    const face = n => rimSprite({id:w.id,finish:"racing-silver"},n);
    silver.drawImage(face(128),x-64,81);
    silver.drawImage(face(64),x-32,224);
    silver.drawImage(face(19),x-64,322);
    silver.drawImage(face(19),x-23,297,76,76);
    for (const [j,m] of [pickup,legacy].entries()) {
      const sprite = showcase(m,look,false);
      const col = i%2, row = Math.floor(i/2);
      cars.drawImage(sprite, col*650+(j===0?0:356),48+row*274+(j===0?0:112));
    }
    cars.fillText("0"+(i+1)+"    "+w.defaultFinish.toUpperCase(),i%2*650+30,255+Math.floor(i/2)*274);
    motion.fillText("0"+(i+1),26,145+i*117);
    for (let j=0;j<9;j++) {
      const sprite = axleWheel(pickup,"rear",j,look);
      motion.fillText("F"+j,107+112*j,70);
      motion.drawImage(sprite,69+112*j,88+i*117,99,99);
    }
    for (const [j,finish] of wheelFinishIds.entries()) {
      colors.drawImage(rimSprite({id:w.id,finish},60),220+i*146,78+66*j);
      if (i===0) colors.fillText(finish.toUpperCase(),24,114+66*j);
    }
    colors.fillText("0"+(i+1),240+146*i,67);
  }
  save("silver",silver); save("finishes",colors); save("vehicles",cars); save("motion",motion);
  // Exercise both render paths, all original axle anchors and actual 48-frame native output.
  let checked = 0;
  for (const m of Object.values(manifests)) for (const axle of ["front","rear"]) {
    const d = m[axle].radius*2+1;
    for (const w of wheelCatalog) {
      const look = { rims:{[axle]:rimSelection(w.id)} };
      const unique=new Set();
      for(let phase=0;phase<48;phase++){
        const canvas=axleWheel(m,axle,phase,look);
        if(canvas.width!==d || canvas.height!==d) throw Error("Off grid "+m.vehicleId);
        const data=canvas.getContext("2d").getImageData(0,0,d,d).data;
        if (data[3] || !data[(d*d-1)*2+3] || data.some((v,i)=>i%4===3 && v!==255 && v!==0)) throw Error("Coverage error");
        unique.add(canvas.toDataURL());
        checked++;
      }
      if(unique.size<8) throw Error("Frozen "+w.id);
    }
  }
  return {files,checked};
}));
for (const [id,b64] of Object.entries(result.files))
  writeFileSync("docs/wheels/"+id+".png",Buffer.from(b64,"base64"));
console.log("Verified",result.checked,"axle sprites");
