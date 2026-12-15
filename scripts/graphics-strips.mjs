import {withWheelArt} from "./wheel-browser.mjs";
import {writeFileSync} from "node:fs";
const png=await withWheelArt(`
  import {scenery} from "./src/game/presentation/art/course";
  import {tracks} from "./src/game/domain/racing/tracks";
  import {surface} from "./src/game/presentation/art/pixels";
  import {CarAnimation} from "./src/game/presentation/art/motion";
  import {manifests} from "./src/game/presentation/art/manifest";
  import {wheelCatalog,rimSelection} from "./src/game/domain/parts/wheels";
  window.art={scenery,tracks,surface,CarAnimation,manifests,wheelCatalog,rimSelection};
`,page=>page.evaluate(()=>{
  const {scenery,tracks,surface,CarAnimation,manifests,wheelCatalog,rimSelection}=window.art;
  const sheet=surface(1280,720);
  const truck=Object.values(manifests).find(m=>m.pickup);
  for(const [i,track] of tracks.entries()){
    const ctx=surface(640,240), car=new CarAnimation();
    for(const d of [1,2]){
      const {layers}=scenery(track.id,d);
      if(layers.length!==4||layers.some(l=>l.width!==640*d||l.height!==240*d))throw Error("Atlas shape");
      layers.forEach(l=>ctx.drawImage(l,0,0,640,240));
    }
    const rim=rimSelection(wheelCatalog[i].id);
    const v={front:{omega:i*3},rear:{slip:i===1?1:0,omega:i*13,slipPowerW:19000},pitch:{transferTravelM:0},speedMps:i*15};
    const p={engine:{rpm:3000,throttle:.9,torqueNm:450,boostPa:10000},gearbox:{shiftRemainingS:0}};
    car.step(v,1/60,3000);
    car.draw(ctx,truck.vehicleId,{paint:i,rims:{front:rim,rear:rim}},v,p,441,210,51,41,true,100,i===4,true,track.id);
    sheet.drawImage(ctx.canvas,i%2*640,Math.floor(i/2)*240);
  }
  return sheet.canvas.toDataURL().split(",")[1];
}));
writeFileSync(process.argv[2],Buffer.from(png,"base64"));
