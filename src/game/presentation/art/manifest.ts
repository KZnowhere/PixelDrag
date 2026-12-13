import { vehicleRegistry } from "../../domain/vehicles/catalog";
import type {ChassisDefinition} from "../../domain/vehicles/definitions";

export const ppm=48;
export const silhouettes={
 // roof onset and end, rake at the rear and front, belt height, nose drop, palette
 coupe:[.35,.54,.13,.72,.37,8,0],
 sports:[.34,.51,.09,.69,.39,10,3],
 hatchback:[.13,.50,.04,.72,.41,7,1],
 sedan:[.31,.57,.14,.74,.4,5,4],
 pickup:[.42,.62,.41,.75,.4,3,2],
 "diesel-truck":[.33,.61,.32,.75,.36,3,1],
 muscle:[.35,.51,.12,.68,.34,3,5],
 classic:[.34,.49,.17,.62,.42,2,3],
 supercar:[.34,.5,.18,.76,.34,11,2],
 hypercar:[.33,.47,.11,.72,.36,13,4],
 drag:[.23,.33,.16,.49,.41,12,5]
} as const;
export const point=(x:number,y:number)=>({x:Math.round(x),y:Math.round(y)});
export type Point=ReturnType<typeof point>;
export function makeManifest(v:ChassisDefinition){
 const profile=silhouettes[v.category]??silhouettes.coupe;
 const width=Math.round(v.lengthM*ppm),height=Math.round(v.heightM*ppm),belt=Math.round(height*profile[4]);
 const axle=(offset:number,r:number)=>{
  const center=point((v.lengthM-offset)*ppm,height-r*ppm);
  return {center,radius:Math.round(r*ppm),ground:point(center.x,height),suspension:point(center.x,center.y-r*ppm)};
 };
 const front=axle(v.frontOverhangM,v.frontTireRadiusM),rear=axle(v.frontOverhangM+v.wheelbaseM,v.rearTireRadiusM);
 const pivot=point(width/2,height*.64),tail=point(5,belt+6),head=point(width-8,belt+profile[5]+4);
 const attachments={chassis:pivot,paint:pivot,window:point(width*profile[0],1),cage:point(width*profile[0],5),hood:point(width*profile[3],belt),livery:pivot,decal:pivot,
 rearBumper:point(2,height-12),frontBumper:point(width-2,height-12),spoiler:point(6,belt),skirt:point(width/2,height-6),exhaust:point(1,height-7),wheelieBar:point(0,height-5),headlight:head,taillight:tail,
 rearFender:rear.suspension,frontFender:front.suspension,damage:pivot,frontBrake:front.center,rearBrake:rear.center,frontWheel:front.center,rearWheel:rear.center};
 const layers=Object.entries(attachments).map(([name,anchor],order)=>{
  const axle=name.startsWith("front")?front:rear;
  const d=2*axle.radius+1;
  return {name,anchor,order,compatible:[v.id],...(/Brake|Wheel/.test(name)?{width:d,height:d}:{width,height})};
 });
 return {vehicleId:v.id,assetId:"midnight-"+v.category,version:1,source:"PixelDrag original procedural art",license:"Project artwork, no third-party sprites",width,height,ppm,profile,belt,front,rear,wheelbaseM:v.wheelbaseM,pivot,attachments,layers};
}
export const manifests=Object.fromEntries(vehicleRegistry.listVehicles().map(v=>[v.id,makeManifest(v)]));
export type Manifest=ReturnType<typeof makeManifest>;
