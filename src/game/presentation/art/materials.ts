import { brush, random, surface, type Density } from "./pixels";
import type { Look } from "./visualLayout";
import type { Manifest } from "./manifest";

const rigs = {
  garage: ["#65e8ff2c","#ff7b9128","#3c51b121"],
  showroom: ["#fcffe875","#bcf2ff47","#9085bd18"],
  water: ["#51cfff63","#ed569d49","#14367d48"],
  professional: ["#61e5ff39","#8573ff3f","#182c632e"],
  street: ["#1fcaff63","#ff31be43","#28196145"],
  industrial: ["#f8a56055","#7cb0fc37","#31405943"],
  international: ["#fff6f750","#cedaff3d","#203d772e"],
  airport: ["#feefce4f","#c7f4ff3b","#56627e25"],
  desert: ["#ffdb9870","#ff7b414d","#76295439"],
};
export type LightRig=keyof typeof rigs;
// A baked directional light rig. The source alpha masks out wells, windows'
// cutouts and the air around aero parts. No per-frame readback or filter.
export function illuminate(ctx:CanvasRenderingContext2D,m:Manifest,look:Look,light:LightRig){
  const {poly,line,rect,glow}=brush(ctx);
  const w=m.width, h=m.height, y=m.pickup?25:m.belt+1;
  const matte=look.finish===1, metallic=look.finish===2;
  ctx.save();
  ctx.globalCompositeOperation="source-atop";
  const [key,rim,ambient]=rigs[light];
  const env=ctx.createLinearGradient(0,0,0,h);
  env.addColorStop(0,key);env.addColorStop(.48,"#ffffff00");env.addColorStop(1,ambient);
  ctx.fillStyle=env;ctx.fillRect(-8,-4,w+16,h+8);
  glow(w*.92,h*.3,74,key,38);
  glow(0,h*.38,61,rim,35);
  poly("#0e1d3d30",0,h*.8,w,h*.73,w,h,0,h);
  // Reflected rows of studio strip lights across the shoulder.
  ctx.globalAlpha=matte ? .22 : metallic ? 1 : .65;
  for(const [a,b] of [[.04,.21],[.25,.48],[.57,.7],[.79,.94]]){
    const x1=w*a,x2=w*b;
    poly("#f8ffff50",x1,y+a*7,x2,y+b*7,x2-4,y+2+b*7,x1-2,y+1+a*7);
    line("#e8ffffbb",x1,y+a*7,x2,y+b*7,.5);
  }
  if(m.pickup){
    poly("#bbecff20",106,7,116,6,110,19,105,17);
    poly("#addff42a",146,7,162,10,153,22,137,21);
    line("#caeef974",151,8,142,21,.5);
    line("#d5edff58",153,8,144,21,.5);
    line("#cdeef9bb",161,5,186,22,.5);
    line("#fff8d6a5",101,64,179,65,.5);
  }
  if(metallic){
    const rng=random(176);
    for(let i=0;i<580;i++) {
      const x=rng(w-14)+7, v=rng(22);
      rect(v>13?"#c4ebff3d":"#fffce783",x,y+v+x/w*5,.5,.5);
    }
  }
  ctx.restore();
}
export function groundShadow(ctx:CanvasRenderingContext2D,m:Manifest,detailed:boolean){
  const {oval}=brush(ctx);
  if(detailed) {
    ctx.save();
    ctx.translate(m.width/2,1);ctx.scale(m.width*.61,9);
    const penumbra=ctx.createRadialGradient(0,0,.12,0,0,1);
    penumbra.addColorStop(0,"#03051ade");penumbra.addColorStop(.72,"#05051578");penumbra.addColorStop(1,"#05071700");
    ctx.fillStyle=penumbra;ctx.fillRect(-1,-1,2,2);ctx.restore();
    oval("#080d2229",m.width/2,1,m.width*.58,6.5);
    oval("#060a1a65",m.width*.49,0,m.width*.54,4.2);
  }
  oval("#030716d8",m.width/2,0,m.width*.51,2.3);
  for(const a of [m.front,m.rear]){
    oval("#020413fa",a.center.x,0,a.radius*.97,1.6);
  }
}
// Snapshot only the lower band once. Fade and break up reflections toward
// grazing angles while keeping contact patches aligned with each axle.
export function reflection(ctx:CanvasRenderingContext2D,d:Density,baseline:number){
  const w=ctx.canvas.width;
  const rows=38*d, copy=surface(w,rows);
  copy.drawImage(ctx.canvas,0,baseline*d-rows,w,rows,0,0,w,rows);
  const rng=random(913);
  ctx.save();
  ctx.resetTransform();
  for(let i=1;i<rows;i++){
    const t=i/rows;
    ctx.globalAlpha=(.36+rng(.09))*(1-t)**1.6;
    const drift=Math.round(d*(rng(5)-2.5)*t*t);
    ctx.drawImage(copy.canvas,0,rows-i-1,w,1,drift,baseline*d+i,w,1);
  }
  ctx.restore();
}
