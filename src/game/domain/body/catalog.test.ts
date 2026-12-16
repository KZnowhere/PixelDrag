import { describe, expect, it } from "vitest";
import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";
import { acquire, appearance, equipBody, partRegistry, previewBody, restoreFactoryAppearance, stock } from "../store";
import { emptyProgression, parseProgression } from "../progression";
import { bodyCatalog, bodyParts, bodySlots, factoryBody, option, slots } from "./catalog";
import { parseBody, resolveBody } from "./fitment";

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
