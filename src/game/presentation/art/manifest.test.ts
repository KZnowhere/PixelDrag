import { describe, it, expect } from "vitest";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { manifests, ppm } from "./manifest";
import { fixtureCatalog } from "../../domain/vehicles/availability";
describe("Side elevation atlas", () => {
  const vehicles = vehicleRegistry.listVehicles();
  it("defines distinct assets and silhouettes", () => {
    expect(new Set(Object.values(manifests).map((m) => m.assetId)).size).toBe(vehicles.length);
    // Same-category future packages can share a procedural profile until their own assets are integrated.
    const legacy = fixtureCatalog.listVehicles().map(v => manifests[v.id]);
    expect(new Set(legacy.map(m => m.profile)).size).toBe(legacy.length);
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
