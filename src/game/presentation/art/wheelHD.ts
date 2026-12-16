import { brakePaint } from "./body/brakes";
import type { Manifest } from "./manifest";
import { brush, surface, type Density } from "./pixels";
import { rimRadius, rimSprite } from "./rims";
import { pickupRimRadius, wheelLook, type Look } from "./visualLayout";

const dark="#060914", iron="#303949", alloy="#919fb1", white="#ededf6";
// Work in physical pixels. The outer tire, mechanical center and rotation are
// invariant under swaps. Only the replaceable insert changes with fitment.
export function wheelHD(m: Manifest, axle:"front"|"rear", frame:number, look:Look, d:Density) {
  const r=m[axle].radius, size=(2*r+1)*d;
  const ctx=surface(size,size), {oval,rect,line}=brush(ctx);
  const {wheel=0,compound}=wheelLook(look,axle);
  const stock=m.pickup?pickupRimRadius(look,axle):r-(compound===2?6:compound?5:3)+(look.offset??0);
  const brake=brakePaint(look);
  const selected=look.rims?.[axle];
  const rim=selected?rimRadius(selected,r,stock):stock;
  const outer=Math.floor((size-1)/2), radius=d*rim+Math.floor((d-1)/2);
  const angle=frame*Math.PI/24;
  ctx.translate(outer,outer);
  function radial(count:number, distance:number, paint:(x:number,y:number)=>void){
    for(let i=0;i<count;i++){
      const a=angle+i*Math.PI*2/count;
      paint(Math.cos(a)*distance,Math.sin(a)*distance);
    }
  }
  oval(dark,0,0,outer);
  oval("#414554",0,-1,outer-2);
  oval("#212330",0,0,outer-3);
  if(compound!==2) radial(52,outer-3,(x,y)=>line("#0f131f",x,y,x*.96-y*.03,y*.96+x*.03,d/2));
  oval("#11131d",0,1,outer-d-1);
  oval("#252934",0,0,outer-2*d);
  oval("#10131c",0,0,outer-2*d-1);
  if(compound===1 || compound===2){
    for (const sign of [-1,1]) for(let j=-6;j<=6;j++){
      const a=angle+j*.07, x=sign*Math.cos(a), y=sign*Math.sin(a);
      line(compound===1?white:"#ffd358",x*(outer-3*d),y*(outer-3*d),
        x*(outer-d-1),y*(outer-d-1),j%2?1:2);
    }
  } else if(compound===3) radial(6,outer-2*d,(x,y)=>oval("#606776",x,y,d));
  oval(iron,0,0,radius+2);oval(dark,0,0,radius+1);
  if(selected){
    ctx.drawImage(rimSprite(selected,(rim*2+1)*d,frame,false,brake?.palette),-radius,-radius);
    return ctx.canvas;
  }
  const metal=[alloy,"#b37436","#9fb5cf","#a42b51"][wheel]??alloy;
  const glint=[white,"#ffce79","#faffff","#ff8394"][wheel]??white;
  oval(metal,0,0,radius);oval(glint,0,-1,radius-1);
  oval(iron,0,0,radius-2);oval(dark,0,-1,radius-d-1);
  const s=radius/28;
  if(!wheel&&m.pickup){
    // Dished stamped steel with twelve vents and a six bolt flange.
    oval(metal,0,0,24*s);oval("#626d80",0,-1,22*s);
    radial(12,20*s,(x,y)=>{
      oval(white,x,y+1,2.8*s);oval(brake && x < -15*s ? brake.fill : dark,x,y,2.5*s);
    });
    oval(iron,0,0,16*s);oval(white,0,-1,15*s);
    oval(alloy,0,1,14*s);oval("#596576",0,0,11*s);
  } else {
    oval(iron,0,0,19*s);oval("#505969",0,0,17*s);
    rect(brake?.fill??"#ca2548",-18*s,-6*s,5*s,13*s);
    rect(brake?.hi??"#ff603b",-18*s,-5*s,2*s,9*s);
    radial([6,8,5,m.pickup?6:4][wheel]??6,25*s,(x,y)=>{
      const t=wheel===1?2:4;
      line(dark,-t*s,-t*s,x-t*s,y-t*s,2*t*s);
      line(metal,-2*s,-2*s,x-2*s,y-2*s,t*s);
      line(glint,-2*s,-2*s,x-2*s,y-2*s,t*s/2);
      if(wheel===1)line(glint,x*.45,y*.45,x*.96-y*.25,y*.96+x*.25,s);
    });
    oval(metal,0,0,9*s);oval(iron,0,0,7*s);
  }
  radial(m.pickup?6:5,(!wheel&&m.pickup?9:6)*s,(x,y)=>{
    oval(dark,x,y,2*s);oval(white,x-.3,y-.5,s);
  });
  oval(dark,0,0,4*s);oval(iron,0,-1,2.8*s);rect(white,-s,-3*s,2*s);
  return ctx.canvas;
}
