import { bodyKey } from "../../domain/body/fitment";
import type { BodySetup } from "../../domain/body/catalog";
import type { WheelSetup } from "../../domain/parts/wheels";
/** Shared pure rendering geometry, never used as mechanical hardware. */
export interface Look {
  custom?: number; finish?: number; hood?: number; flares?: number; cover?: number;
  bar?: number; chute?: number; heightMm?: number; frontCompound?: number;
  paint?: number; wheel?: number; wing?: number; stripe?: number; kit?: number;
  pipe?: number; compound?: number; cage?: number; damage?: number; offset?: number;
  wheelHardware?: number;
  body?: BodySetup;
  rims?: WheelSetup;
}
type Axle = "front" | "rear";
type Anchor = { center: { x: number; y: number }; radius: number };
type VisualModel = {
  vehicleId: string; assetId: string; category: string; width: number; height: number;
  pickup: boolean; profile: readonly number[]; front: Anchor; rear: Anchor;
};
export function resolveLook(m: VisualModel, look: Look = {}): Look {
  return { paint:m.profile[6], stripe:m.category==="coupe"?1:0,
    wing:/pickup|truck|classic|muscle/.test(m.category)?0:1, kit:m.pickup?0:1, ...look };
}
const fields = ["custom","finish","hood","flares","cover","bar","chute","paint","wing","stripe","kit","pipe","cage","damage"] as const;
export function bodyTextureKey(m: VisualModel, look: Look) {
  return JSON.stringify([m.vehicleId,m.assetId,...fields.map(k=>look[k]??null),...(look.body && bodyKey(look.body) ? [bodyKey(look.body)] : [])]);
}
export function wheelLook(look: Look, axle: Axle): Look {
  return {wheel:look.wheel??0,...(look.rims?.[axle] && { rims: { [axle]:look.rims[axle] } }),wheelHardware:look.wheelHardware,
    compound:axle==="front"?look.frontCompound??look.compound??0:look.compound??0,offset:look.offset??0};
}
export function wheelTextureKey(m: VisualModel, axle: Axle, look: Look) {
  const l=wheelLook(look,axle), rim=look.rims?.[axle];
  return JSON.stringify([m.vehicleId,m.assetId,axle,m[axle].radius,l.wheel,l.wheelHardware??null,l.compound,l.offset,
    ...(look.body?.calipers ? [look.body.calipers] : []),
    ...(rim ? [rim.id,rim.finish,rim.size] : [])]);
}
export function showcaseKey(m: VisualModel, look: Look, driver: boolean) {
  return JSON.stringify([bodyTextureKey(m,look),wheelTextureKey(m,"front",look),wheelTextureKey(m,"rear",look),look.heightMm??0,driver]);
}
export function pickupRimRadius(look: Look, axle: Axle) {
  const l=wheelLook(look,axle), hardware=l.wheelHardware??l.wheel;
  return hardware?Math.max(5,Math.min(13,(l.compound===2?9:l.compound===1?10:11)+(l.offset??0))):9;
}
export function wheelPlacement(m: VisualModel, axle: Axle, compression=0) {
  const a=m[axle],r=a.radius,size=2*r+1;
  const squash=Math.max(0,Math.min(r-1,Math.round(compression)));
  return {x:a.center.x-r,y:a.center.y-m.height-r+squash,width:size,height:size-squash};
}
export function wheelFrame(angle: number) {
  return ((Math.round(angle*24/Math.PI)%48)+48)%48;
}
/** Independent cosmetic seed: never consume the driver RNG. */
export function opponentTrim(seed: number) {
  const n=(Math.imul((seed>>>0)^0x9e3779b9,1664525)+1013904223)>>>0;
  return {paint:n%6,stripe:(n>>>8)%3,wheel:1};
}
/** Respect both raster caps without stretching the aspect ratio. */
export function rasterSize(width:number,height:number,density:number,dpr=1) {
  if(![width,height,density,dpr].every(n=>Number.isFinite(n)&&n>0)) throw Error("Invalid viewport");
  const ratio=width/height, desired=density*Math.min(2,Math.max(1,dpr))*Math.max(360,Math.min(width,480*ratio));
  const w=Math.min(desired,1200,800*ratio);
  return {width:Math.max(1,Math.round(w)),height:Math.max(1,Math.round(w/ratio))};
}

/** Phaser draws in backing pixels. CSS sets the screen size independently. */
export function backingSize(width:number, height:number, dpr:number) {
  const scale=Math.min(Math.max(1,dpr),2,1920/width,1200/height);
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
/** Static detail is independent of motion preferences. Never feed these
 * projection choices back into the setup, fixed clock or tire model. */
export function graphicsPlan(settings: {graphics:"standard"|"simple";resolution:number;reducedMotion:boolean}, systemMotionReduced=false){
  const simple=settings.graphics==="simple";
  return {
    bay:simple?1:settings.resolution<85?2:3,
    strip:simple?1:2,
    effects:!simple&&!settings.reducedMotion&&!systemMotionReduced,
  } as const;
}
