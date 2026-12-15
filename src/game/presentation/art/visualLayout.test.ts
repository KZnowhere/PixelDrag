import { describe, expect, it } from "vitest";
import { manifests } from "./manifest";
import { appearance } from "../../domain/store";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { graphicsPlan, backingSize, bodyTextureKey, opponentTrim, pickupRimRadius, rasterSize, resolveLook, showcaseKey, wheelFrame, wheelLook, wheelPlacement, wheelTextureKey } from "./visualLayout";
const id="kairo-d300-ec-2026",m=manifests[id], config=vehicleRegistry.stockConfiguration(id);
describe("CP06 modular visual projection",()=>{
  it("preserves model defaults and isolated cosmetic layers",()=>{
    const look=resolveLook(m,{paint:4,kit:2,hood:1,bar:1,chute:1});
    expect(look).toMatchObject({paint:4,kit:2,hood:1,bar:1,chute:1});
    expect(bodyTextureKey(m,look)).not.toBe(bodyTextureKey(m,{...look,paint:2}));
    for(const a of ["front","rear"] as const)
      expect(wheelTextureKey(m,a,look)).toBe(wheelTextureKey(m,a,{...look,paint:2}));
    expect(bodyTextureKey(m,{paint:1,kit:2})).toBe(bodyTextureKey(m,{kit:2,paint:1}));
    expect(showcaseKey(m,{heightMm:-20},false)).not.toBe(showcaseKey(m,{},false));
  });
  it("keeps functional geometry, tire compounds and exhaust binding through overrides",()=>{
    const car={id:"truck",configuration:config,installed:["gold","radial","front-sport","header","titanium"]};
    const old=appearance(car);
    for(const design of [0,1,2,3]){
      const look=appearance({...car,style:{wheelOverride:design,pipeOverride:2}});
      expect(look.wheel).toBe(design);
      expect(look).toHaveProperty("wheelHardware",1);
      expect(wheelLook(look,"front").compound).toBe(3);
      expect(wheelLook(look,"rear").compound).toBe(1);
      expect(look.pipe).toBe(1);
      for(const a of ["front","rear"] as const)expect(pickupRimRadius(look,a)).toBe(pickupRimRadius(old,a));
    }
    expect(appearance({...car,installed:car.installed.filter(i=>i!=="titanium"),style:{pipeOverride:2}}).pipe).toBe(2);
  });
  it("renders separately equipped tire compounds on the two axles",()=>{
    const car={id:"test",configuration:vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"),installed:["sport","front-sport"]};
    expect(appearance(car)).toMatchObject({compound:3,frontCompound:3});
  });
  it("aligns all axle sprites to the model-specific anchors in both scenes",()=>{
    for(const model of Object.values(manifests))for(const a of ["front","rear"] as const){
      const p=wheelPlacement(model,a), q=wheelPlacement(model,a,4);
      expect(p.x+model[a].radius).toBe(model[a].center.x);
      expect(q.x).toBe(p.x);
      expect(q.width).toBe(p.width);
      expect(q.y+q.height).toBe(p.y+p.height);
      expect(q.height).toBeGreaterThan(0);
    }
  });
  it("keeps separate bounded 48-frame wheel caches and isolated cosmetic seeds",()=>{
    for(let i=-120;i<=120;i++){const a=i*Math.PI/24;expect(wheelFrame(a)).toBeGreaterThanOrEqual(0);expect(wheelFrame(a)).toBeLessThan(48);expect(wheelFrame(a+2*Math.PI)).toBe(wheelFrame(a));}
    expect(opponentTrim(73)).toEqual(opponentTrim(73));
    expect(new Set(Array.from({length:20},(_,i)=>JSON.stringify(opponentTrim(i)))).size).toBeGreaterThan(3);
  });
  it("keeps aspect ratio while respecting raster caps at portrait, landscape and extreme ratios",()=>{
    for(const [w,h] of [[320,568],[568,320],[390,844],[844,390],[768,1024],[1280,720],[1920,1080],[100,2000],[2000,100]])
      for(const d of [.5,1,2]){
        const r=rasterSize(w,h,d);
        expect(r.width).toBeLessThanOrEqual(1200);expect(r.height).toBeLessThanOrEqual(800);
        expect(Math.abs(r.width-r.height*w/h)).toBeLessThanOrEqual(.5+.5*w/h+1e-8);
      }
    expect(()=>rasterSize(0,100,1)).toThrow("Invalid viewport");
  });
});

it("retains HD strip detail inside the texture budget",()=>{
  expect(rasterSize(1920,720,1)).toEqual({width:1200,height:450});
  expect(rasterSize(390,500,1)).toEqual({width:374,height:480});
  expect(rasterSize(960,480,.5)).toEqual({width:480,height:240});
});
it("samples high DPI once and bounds the two backing canvases",()=>{
  expect(backingSize(390,844,3)).toEqual({width:555,height:1200});
  expect(rasterSize(500,300,1,2)).toEqual({width:1000,height:600});
  expect(rasterSize(500,300,1,4)).toEqual(rasterSize(500,300,1,2));
  expect(()=>rasterSize(640,360,1,NaN)).toThrow();
});
it("separates static quality from the motion and resolution preferences",()=>{
  const standard={graphics:"standard" as const,resolution:100,reducedMotion:false};
  expect(graphicsPlan(standard)).toEqual({bay:3,strip:2,effects:true});
  expect(graphicsPlan({...standard,resolution:60})).toEqual({bay:2,strip:2,effects:true});
  expect(graphicsPlan({...standard,graphics:"simple"})).toEqual({bay:1,strip:1,effects:false});
  for(const plan of [graphicsPlan(standard,true),graphicsPlan({...standard,reducedMotion:true})])
    expect(plan).toEqual({bay:3,strip:2,effects:false});
});

it("preserves backing aspect and caps pixel area on portrait and wide displays",()=>{
  for(const [w,h] of [[320,568],[844,390],[1280,720],[1920,1080],[390,844],[2560,1440]]){
    for(const d of [1,1.5,2,3]){
      const backing=backingSize(w,h,d);
      expect(backing.width).toBeLessThanOrEqual(1920);
      expect(backing.height).toBeLessThanOrEqual(1200);
      expect(Math.abs(backing.width-backing.height*w/h)).toBeLessThanOrEqual(.5+.5*w/h);
    }
  }
});
