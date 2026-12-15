import { withWheelArt } from "./wheel-browser.mjs";
const count=await withWheelArt(`
  import {manifests} from "./src/game/presentation/art/manifest";
  import {vehicleWheel} from "./src/game/presentation/art/car.ts";
  import {wheelCatalog,rimSelection} from "./src/game/domain/parts/wheels";
  window.layers={manifests,vehicleWheel,wheelCatalog,rimSelection};
`,page=>page.evaluate(()=>{
  const {manifests,vehicleWheel,wheelCatalog,rimSelection}=window.layers;
  let count=0;
  for(const m of Object.values(manifests))for(const name of ["front","rear"])for(const d of [2,3]){
    const size=(m[name].radius*2+1)*d;
    for(const wheel of wheelCatalog){
      const look={rims:{[name]:rimSelection(wheel.id)}};
      const hashes=new Set();
      for(let k=0;k<48;k++){
        const c=vehicleWheel(m,name,k,look,d);
        if(c.width!==size||c.height!==size)throw Error("Off grid "+m.assetId);
        const data=c.getContext("2d").getImageData(0,0,size,size).data;
        const pixels=new Uint32Array(data.buffer);
        let hash=0;
        if(data[3]||data[(size+1)*Math.floor(size/2)*4+3]!==255) throw Error("Coverage "+wheel.id);
        for(let j=0;j<pixels.length;j++) {
          if(data[j*4+3]%255!==0)throw Error("Partial alpha "+m.assetId+" "+wheel.id);
          hash=Math.imul(hash^pixels[j],16777619);
        }
        hashes.add(hash);
        count++;
      }
      if(hashes.size<8)throw Error("Frozen "+wheel.id);
    }
  }
  return count;
}));
console.log("Verified",count,"HD axle sprites");
