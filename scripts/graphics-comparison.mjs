// Assemble pairs of unmodified game captures from graphics-qa.mjs.
import sharp from "sharp";
import {join} from "node:path";
import {mkdirSync} from "node:fs";
const [root,dest]=process.argv.slice(2);
if(!root||!dest)throw Error("Provide parent of before/after and destination directory");
mkdirSync(dest,{recursive:true});
async function comparison(file,width,rows){
  const gap=20;
  const panels=[];
  const caption=(text,left,top,color,size=19)=>panels.push({
    left,top,input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="35"><text font-size="${size}" font-family="DejaVu Sans" font-weight="bold" x="0" y="24" fill="${color}">${text}</text></svg>`),
  });
  for(const col of [0,1])caption(col?"GRAPHICS V2":"BEFORE",gap+col*(gap+width),10,col?"#55f2dd":"#b2c6e7");
  let y=56;
  for(const [name,label,crop] of rows){
    caption(label,gap,y,"#e2eaff",16);
    y+=36;
    let height=0;
    for(const [col,side] of ["before","after"].entries()){
      let shot=sharp(join(root,side,name+".png"));
      if(crop){
        const [left,top,width,height]=crop;
        shot=shot.extract({left,top,width,height});
      }
      const {data,info}=await shot.resize({width,kernel:sharp.kernel.nearest}).png().toBuffer({resolveWithObject:true});
      panels.push({input:data,left:gap+col*(gap+width),top:y});
      if(height&&height!==info.height)throw Error("Capture dimensions diverged");
      height=info.height;
    }
    y+=height+gap;
  }
  await sharp({create:{width:width*2+gap*3,height:y,channels:3,background:"#0b1426"}})
    .composite(panels).webp({lossless:true}).toFile(join(dest,file+".webp"));
}
await comparison("vehicle",768,[
  ["garage","D300  /  FACTORY BODY AND STEEL WHEELS",[68,306,694,246]],
  ["kit","D300  /  DRAG KIT AND OCEAN PAINT",[68,306,694,246]],
  ["wheels","D300  /  TWIN SPOKES IN CHAMPAGNE GOLD",[25,304,745,244]],
  ["wheels","WHEEL SELECTION  /  SIX DESIGNS",[810,154,444,198]],
]);
await comparison("bays",680,[["garage","GARAGE"],["dealer","DEALERSHIP"],["wheels","LIVE CUSTOMIZATION"]]);
await comparison("racing",680,[["track","SOLO"],["smoke","BURNOUT"],["desktop","RACE  /  DESKTOP"],["landscape","RACE  /  PHONE LANDSCAPE"]]);
await comparison("portrait",390,[["portrait","RACE  /  PHONE PORTRAIT"]]);
