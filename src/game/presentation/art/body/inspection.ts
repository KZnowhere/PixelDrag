import type { BodyVariant } from "../../../domain/body/catalog";
import { bodyOffset, type Look } from "../car";
import type { Manifest } from "../manifest";
import { exhaustRoute } from "./exhaust";

export function inspectionArea(part: BodyVariant, m: Manifest, look: Look) {
  const [x,y,w,h] = part.render.mount;
  const offset = part.slot === "calipers" ? 0 : bodyOffset(m,look);
  if(part.render.section === "exhaust") {
    const tip = exhaustRoute(look).outlets[0];
    const hood=tip.y<20;
    return [tip.x+3,tip.y+offset+(hood?6:0),hood?48:36,hood?30:22];
  }
  if(part.slot==="mudguards") return [34,64+offset,29,20];
  if(part.slot==="chute") return [-6,45+offset,51,35];
  if(part.slot==="roof") return [122,2+offset,87,29];
  return [x,y+offset,w,h];
}

// Same frame as the vehicle bay. Include dependent fittings and current paint.
export function inspectPart(p: CanvasRenderingContext2D, source: HTMLCanvasElement, m:Manifest,
  look:Look, part:BodyVariant, left:number, top:number, width:number, height:number) {
  const [cx,cy,cw,ch]=inspectionArea(part,m,look);
  const d=source.width/(m.width+90), scale=Math.min(width/cw,height/ch);
  p.imageSmoothingEnabled=false;
  p.drawImage(source,(40+cx-cw/2)*d,(36+cy-ch/2)*d,cw*d,ch*d,
    left+(width-scale*cw)/2,top+(height-scale*ch)/2,cw*scale,ch*scale);
}
