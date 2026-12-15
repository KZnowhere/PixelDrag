import { withWheelArt } from "./wheel-browser.mjs";
import { writeFileSync } from "node:fs";
const images = await withWheelArt(`
  import {manifests} from "./src/game/presentation/art/manifest";
  import {vehicleBody,vehicleWheel,showcase} from "./src/game/presentation/art/car.ts";
  import {wheelCatalog,rimSelection} from "./src/game/domain/parts/wheels";
  window.art={manifests,vehicleBody,vehicleWheel,showcase,wheelCatalog,rimSelection};
`,page=>page.evaluate(()=>{
  const {manifests,vehicleBody,vehicleWheel,showcase,wheelCatalog,rimSelection}=window.art;
  const truck=manifests["kairo-d300-ec-2026"];
  if(!truck.pickup||Object.keys(manifests).length!==1) throw Error("Incorrect release catalog");
  function panel(w,h){
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    const ctx=c.getContext("2d");
    ctx.imageSmoothingEnabled=true;
    ctx.fillStyle="#253651";ctx.fillRect(0,0,w,h);
    return ctx;
  }
  for(const m of [truck]){
    for(const d of [1,2,3]){
      const shell=vehicleBody(m,{},d);
      if(shell.width!==(m.width+48)*d || shell.height!==(m.height+16)*d) throw Error(m.assetId);
      if(shell!==vehicleBody(m,{wheel:2},d)) throw Error("Wheel invalidated paint");
      for(const side of ["front","rear"]){
        const wheel=vehicleWheel(m,side,0,{},d);
        if(wheel!==vehicleWheel(m,side,0,{paint:3},d))throw Error("Paint invalidated wheel");
      }
    }
  }
  const variants=panel(1600,900);
  for(const [i,w] of wheelCatalog.entries()){
    const rim=rimSelection(w.id);
    const c=showcase(truck,{rims:{front:rim,rear:rim},paint:i,kit:i%3,hood:i%2,cover:i%2,
      flares:i%2,wing:i%3,bar:i%2,pipe:i%3,stripe:i%3,cage:i%2,chute:i===5?1:0,finish:i%3},false);
    variants.drawImage(c,(i%2)*800-12,Math.floor(i/2)*300-60,818,382);
  }
  const lights=panel(1440,720);
  for(const [i,light] of ["garage","showroom","water","professional","airport","desert","street","industrial","international"].entries()){
    const vehicle=showcase(truck,{paint:1},false,3,light);
    lights.drawImage(vehicle,i%3*480,Math.floor(i/3)*240,480,224);
  }
  return {lights:lights.canvas.toDataURL(),variants:variants.canvas.toDataURL(),truck:showcase(truck,{},false).toDataURL()};
}));
for(const [name,data] of Object.entries(images)) writeFileSync(process.argv[2]+"/"+name+".png",Buffer.from(data.split(",")[1],"base64"));
