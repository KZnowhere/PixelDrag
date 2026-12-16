import { describe, expect, it } from "vitest";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, appearance, applyAppearance, equipBody, partRegistry, previewBody, restoreFactoryAppearance, stock } from "../store";
import { emptyProgression, parseProgression, type PlayerProgression } from "../progression";
import { bodyCatalog, bodyParts, bodySlots, factoryBody, option, slots } from "./catalog";
import { parseBody, requirements, resolveBody } from "./fitment";

const base = acquire(emptyProgression(), "truck", kairoId);
describe("KB02 body inventory", () => {
  it("keeps free states outside the paid registry and classifies all unlocks", () => {
    expect(bodySlots).toHaveLength(46);
    expect(bodyCatalog).toHaveLength(176);
    expect(new Set(bodyCatalog.map(v => v.id)).size).toBe(176);
    expect(bodyParts).toHaveLength(102);
    for (const v of bodyCatalog) {
      expect(v.vehicleId).toBe(kairoId);
      expect(v.render.mount).toHaveLength(4);
      expect(v.label.every(Boolean)).toBe(true);
      expect(v.id).toMatch(/^kd300-[a-z-]+$/);
      expect(v.price).toBeGreaterThanOrEqual(0);
      expect(partRegistry.has(v.id)).toBe(v.price > 0);
      if (v.price) expect(partRegistry.get(v.id)).toMatchObject({kind:"COSMETIC", visual:"body-panel", price:v.price});
      expect(slots[v.slot].variants[0][0]).toBe(factoryBody[v.slot]);
      expect(resolveBody(appearance(previewBody(base.vehicles[0], v.id))).visible[v.slot]).toBe(v.code);
    }
    expect(base.vehicles[0].body).toBeUndefined();
  });
  it("rejects corrupt or unowned parts and duplicate checkout", () => {
    const part = bodyParts[0];
    const car = base.vehicles[0];
    expect(() => equipBody(base, car, part.id)).toThrow("Unowned");
    expect(() => parseProgression({...base, vehicles:[previewBody(car, part.id)]})).toThrow("Unowned");
    const bought = stock(base, part, 1);
    expect(() => stock(bought, part, 1)).toThrow("already");
    expect(() => stock(bought, part, -1)).toThrow("sold");
    expect(() => parseBody({ hood:"red" }, kairoId)).toThrow();
    expect(() => parseBody({ massKg:24 }, kairoId)).toThrow();
    expect(() => parseBody({ hood:"removed" }, "other")).toThrow();
  });
  it("suspends a child and preserves its saved selection and ownership", () => {
    const pins = option("pins","lock");
    const paid = stock(base, bodyParts.find(v=>v.id===pins.id)!, 1);
    const fitted = equipBody(paid,paid.vehicles[0],pins.id);
    const next = parseProgression(JSON.parse(JSON.stringify(equipBody(fitted,fitted.vehicles[0],option("hood","removed").id))));
    const state = resolveBody(appearance(next.vehicles[0]));
    expect(state.blocked.pins).toBe("hood");
    expect(state.selected).toMatchObject({ pins:"lock", hood:"removed" });
    expect(state.visible.pins).toBe("none");
    expect(() => equipBody(next,next.vehicles[0],pins.id)).toThrow("Incompatible");
    const restored = equipBody(next,next.vehicles[0],option("hood","stock").id);
    expect(resolveBody(appearance(restored.vehicles[0])).visible.pins).toBe("lock");
    const reset = restoreFactoryAppearance(next,next.vehicles[0]);
    expect(resolveBody(appearance(reset.vehicles[0])).visible).toEqual(factoryBody);
    expect(reset.parts).toEqual(paid.parts);
  });
  it("overrides just one inherited panel", () => {
    const s=resolveBody({kit:2,hood:1,bar:1,pipe:2,flares:1,body:{rearBumper:"stock",hood:"removed",quarter:"stock"}});
    expect(s.visible).toMatchObject({frontBumper:"drag",rearBumper:"stock",skirts:"drag",hood:"removed",bar:"extended",
      layout:"side",frontFender:"riveted",quarter:"stock"});
    expect(s.blocked.fogs).toBe("frontBumper");
  });
});

describe("KB07 migration and dependency matrix",()=>{
  it("reads numeric saves repeatedly, applies independent overrides and retains unrelated choices",()=>{
    const style={kit:2,hood:1,wing:1,pipe:2,bar:1,flares:1,cover:1,chute:1,cage:1,custom:252546,finish:2};
    const input={...base, vehicles:[{...base.vehicles[0],style}]};
    const bytes=JSON.stringify(input);
    const saved=parseProgression(input), before=saved.vehicles[0];
    const inherited=resolveBody(appearance(before)).visible;
    expect(inherited).toMatchObject({frontBumper:"drag",rearBumper:"drag",skirts:"drag",lip:"drag",
      hood:"carbon",spoiler:"gt",layout:"side",bar:"extended",frontFender:"riveted",quarter:"riveted",
      cover:"stock",chute:"single",cage:"street"});
    for (const key of bodySlots) expect(option(key,inherited[key]).price).toBe(0);
    expect(parseProgression(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(JSON.stringify(input)).toBe(bytes);
    const open=equipBody(saved,before,option("hood","removed").id);
    const painted=applyAppearance(open,before,{paint:2});
    expect(resolveBody(appearance(painted.vehicles[0])).visible.hood).toBe("removed");
    const change=applyAppearance(painted,before,{hood:1});
    expect(resolveBody(appearance(change.vehicles[0])).visible).toEqual(inherited);
    expect(change.parts).toEqual(saved.parts);
    expect(change.vehicles[0].style).toEqual({...before.style,paint:2});
  });
  it("explains and reverses every mount conflict with no inventory loss",()=>{
    const all=bodyParts.reduce<PlayerProgression>((p,item)=>stock(p,item,1),base);
    let blocked=0;
    for(const slot of bodySlots) {
      const rule=requirements[slot];
      if(!rule) continue;
      const accessory=bodyCatalog.find(v=>v.slot===slot && v.state==="fitted")!;
      const source=equipBody(all,all.vehicles[0],accessory.id);
      for(const [code] of slots[rule.mount].variants) {
        const next=parseProgression(equipBody(source,source.vehicles[0],option(rule.mount,code).id));
        const visual=resolveBody(appearance(next.vehicles[0]));
        expect(visual.selected[slot]).toBe(accessory.code);
        expect(next.parts).toEqual(all.parts);
        if(rule.excludes?.includes(code) || (rule.allowed && !rule.allowed.includes(code))) {
          blocked++;
          expect(visual.blocked[slot]).toBe(rule.mount);
          expect(visual.visible[slot]).not.toBe(accessory.code);
          const fixed=equipBody(next,next.vehicles[0],option(rule.mount,factoryBody[rule.mount]).id);
          expect(resolveBody(appearance(fixed.vehicles[0])).visible[slot]).toBe(accessory.code);
        } else expect(visual.visible[slot]).toBe(accessory.code);
      }
    }
    expect(blocked).toBeGreaterThan(20);
  });
});
