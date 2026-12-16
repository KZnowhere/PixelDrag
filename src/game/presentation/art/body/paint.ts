import type { FittedBody } from "../../../domain/body/catalog";
import type { Paint } from "../d300";
import { brush, type Density } from "../pixels";

export const ink="#080e1b", pit="#111b29", iron="#253247", steel="#56667f",
  alloy="#91a7bf", silver="#c6deed", ice="#efffff", red="#fa473a", ember="#a62035";

export function painter(ctx: CanvasRenderingContext2D, c: Paint, b: FittedBody, d: Density) {
  const pen = brush(ctx);
  const cut = (...path: number[]) => {
    ctx.save();
    ctx.globalCompositeOperation="destination-out";
    pen.poly(ink, ...path);
    ctx.restore();
  };
  // 2-over-2 diagonal twill. The specular band crosses multiple strands.
  function carbon(matte: boolean, ...points: number[]) {
    const ys=points.filter((_,i)=>i%2);
    const top=Math.min(...ys), h=Math.max(...ys)-top;
    const palette=matte ? ["#1a2432","#242d3b","#2e3746","#394554","#424f61"]
      : ["#0c1220","#192236","#303d50","#4a5c73","#8299ad"];
    for (let row=Math.round(top*d); row<(top+h)*d; row++) {
      const y=row/d, cuts:number[]=[];
      for (let i=0;i<points.length;i+=2) {
        const j=(i+2)%points.length, a=points[i+1], z=points[j+1];
        if ((a<=y && y<z)||(z<=y && y<a)) cuts.push(points[i]+(points[j]-points[i])*(y-a)/(z-a));
      }
      cuts.sort((a,z)=>a-z);
      for(let j=0;j+1<cuts.length;j+=2) {
        for(let col=Math.round(cuts[j]*d);col<=Math.round(cuts[j+1]*d);col++) {
          const f=(y-top-col*.02/d)/h;
          const glint=f<.04?2:f<.17?1:f<.45?0:f>.72?0:1;
          const twill=(col+row+((row>>1)&1))&3;
          const level=glint+(twill===1?2:twill===0?1:0);
          pen.rect(palette[level],col/d,y,1/d,1/d);
        }
      }
    }
    pen.line(matte?steel:alloy,points[0],points[1],points[2],points[3],.6);
  }
  function bolt(x:number,y:number) {
    pen.oval(pit,x,y,1);pen.rect(silver,x-.35,y-.4,.8,.8);
  }
  return { ...pen, ctx, c, b, d, cut, carbon, bolt };
}
export type Painter = ReturnType<typeof painter>;
