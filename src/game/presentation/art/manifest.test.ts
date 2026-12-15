import { describe, it, expect } from "vitest";
import { manifests, ppm, makeManifest } from "./manifest";
import { productionCatalog } from "../../domain/vehicles/availability";
import { retiredPrototypeIds } from "../../domain/vehicles/retiredIds";
describe("Side elevation atlas", () => {
  const vehicles = productionCatalog.listVehicles();
  it("contains only released vehicle visuals and unique asset IDs", () => {
    expect(Object.keys(manifests).sort()).toEqual(vehicles.map(v => v.id).sort());
    expect(new Set(Object.values(manifests).map(m => m.assetId)).size).toBe(vehicles.length);
  });
  it("rejects historical prototype graphics rather than generating a placeholder", () => {
    for (const id of retiredPrototypeIds) {
      expect(manifests[id]).toBeUndefined();
      // A synthetic ID mutation of real released content tests rejection without
      // resurrecting the historical chassis or generating a new model.
      for (const v of vehicles)
        expect(() => makeManifest({...v,id})).toThrow(/No released vehicle visual package/);
    }
  });
  for (const v of vehicles)
    it(v.id, () => {
      const m = manifests[v.id];
      expect(Math.abs(m.front.center.x - m.rear.center.x - v.wheelbaseM * ppm)).toBeLessThanOrEqual(1);
      for (const a of [m.front, m.rear]) {
        expect(a.center.y + a.radius).toBe(m.height);
        expect(a.ground.x).toBe(a.suspension.x);
        expect(a.ground.y).toBe(m.height);
      }
      for (const { anchor, compatible } of m.layers) {
        expect(compatible).toContain(v.id);
        expect(anchor.x).toBeGreaterThanOrEqual(0);
        expect(anchor.x).toBeLessThan(m.width);
        expect(anchor.y).toBeLessThan(m.height);
      }
    });
});
