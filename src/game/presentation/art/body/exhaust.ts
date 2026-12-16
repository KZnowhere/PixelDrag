import type { FittedBody } from "../../../domain/body/catalog";
import type { Look } from "../visualLayout";
import { alloy, ice, ink, iron, steel, type Painter } from "./paint";

function outlet(x:number,y:number,dx:number,dy:number) {
  return {x,y,dx,dy,smoke:[x,y],flame:null} as const;
}
const rear=outlet(17,68,-1,-.4);
export const exhaustRoutes = {
  stock: { mount:[33,67], mask:"beneath-step", outlets:[rear] },
  straight: { mount:[29,67], mask:"beneath-step", outlets:[outlet(-2,68,-1,-.18)] },
  side: { mount:[96,67], mask:"rocker-cutout", outlets:[outlet(87,67,-.65,-.42)] },
  hood: { mount:[211,30], mask:"engine-collar", outlets:[outlet(211,14,-.42,-1)] },
  fender: { mount:[200,39], mask:"fender-collar", outlets:[outlet(194,38,-.68,-.6)] },
  dual: { mount:[30,67], mask:"beneath-step", outlets:[outlet(1,67,-1,-.33),outlet(6,72,-1,-.22)] },
} as const satisfies Record<FittedBody["layout"],unknown>;

export const exhaustRoute=(look:Look)=>exhaustRoutes[look.body?.layout ?? (look.pipe===2?"side":"stock")];
const ramp={
  steel:[iron,steel,alloy], polished:[steel,"#b8d2e9",ice], titanium:["#522f87","#9271ed","#6aeaff"],
  black:["#080b16","#191e2e","#485265"], heat:["#4f3750","#bc6c53","#ffcd68"],
};
export function exhaust(p:Painter) {
  const { b,rect,oval,line,poly,bolt }=p;
  const route=exhaustRoutes[b.layout], [x0,y0]=route.mount;
  const [low,base,hi]=ramp[b.metal];
  for(const {x,y} of route.outlets) {
    const vertical=b.layout==="hood", collar=b.layout==="side"||b.layout==="fender";
    const radius=b.tip==="large"?4:b.tip==="oval"?3.8:2.9;
    const angle=b.tip==="angle", slash=b.tip==="slash";
    const ax=x+(vertical?0:6), ay=y+(vertical?9:angle?-3:0);
    if (collar || vertical) {
      const cy=vertical?27:y;
      oval(ink,x,cy,6,vertical?3:5);oval(steel,x,cy,5,vertical?2:4);
      for(const i of [-1,1]) bolt(x+i*4.6,cy);
    }
    for (const [color,n] of [[ink,6],[low,4.5],[base,3],[hi,1]] as const) {
      line(color,x0-n/2,y0-n/2,ax-n/2,ay-n/2,n);
      line(color,ax-n/2,ay-n/2,x-n/2,y-n/2,n);
    }
    if (b.metal==="heat"||b.metal==="titanium") {
      for (const [i,color] of [hi,"#795bc7","#416dcf"].entries()) {
        if(vertical) rect(color,x-2,y+4+i,4);
        else rect(color,x+4+i,y-2-(angle?2:0),1,4);
      }
    }
    const w=vertical||collar?radius:radius*.68,h=vertical?radius*.57:b.tip==="oval"?2.1:radius;
    if(slash) {
      poly(ink,x-w+1,y-h,x+w+1,y-h,x+w-1,y+h,x-w-1,y+h);
      line(hi,x+1-w,y-h,x-w-1,y+h);line(base,x+w+1,y-h,x+w-1,y+h);
    } else {
      oval(low,x,y,w+.8,h+.7);oval(hi,x,y,w,h);oval(ink,x,y+.2,w-.8,h-.6);
      if(angle) line(base,x-w,y+h-1,x+w,y+h-2);
    }
  }
}
