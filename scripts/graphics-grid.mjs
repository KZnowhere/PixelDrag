import {withWheelArt} from "./wheel-browser.mjs";
import {writeFileSync} from "node:fs";
const image=await withWheelArt(`
  import {brush,surface} from "./src/game/presentation/art/pixels";
  window.grid={brush,surface};
`,page=>page.evaluate(()=>{
  const {brush,surface}=window.grid;
  const out=surface(480,132);
  for(const [index,d] of [1,3].entries()){
    const ctx=surface(80,44,d);
    const {rect,line,poly,oval}=brush(ctx);
    rect("#13253c",0,0,80,44);
    poly("#476bb2",2,27,25,7,53,9,77,26);
    line("#98fefe",2,26,25,6,1/d);
    oval("#efb559",40,23,17,16);
    oval("#142238",40,23,15,14);
    for(let j=0;j<6;j++)line("#efb559",39,22,39+15*Math.cos(j*1.047),22+14*Math.sin(j*1.047),2);
    if(ctx.getImageData(40*d,7*d,1,1).data[0]!==239)throw Error("Rim coverage");
    const data=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
    if(ctx.imageSmoothingEnabled||ctx.canvas.width!==d*80||data.some((v,i)=>i%4===3&&v!==255))throw Error("Grid error");
    out.drawImage(ctx.canvas,index*240,0,240,132);
  }
  return out.canvas.toDataURL().split(",")[1];
}));
writeFileSync(process.argv[2],Buffer.from(image,"base64"));
