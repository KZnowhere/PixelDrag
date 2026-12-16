import { expect, it } from "vitest";
import { slots } from "../../../domain/body/catalog";
import { exhaustRoute } from "./exhaust";
import { bodyTextureKey, wheelTextureKey } from "../visualLayout";
import { manifests } from "../manifest";
const model=manifests["kairo-d300-ec-2026"];
it("binds every tip and finish to the same outlet as its route",()=>{
  const keys=new Set<string>();
  for(const [layout] of slots.layout.variants) for(const [metal] of slots.metal.variants)
    for(const [tip] of slots.tip.variants) {
      const look={body:{layout,metal,tip}};
      keys.add(bodyTextureKey(model,look));
      const route=exhaustRoute(look);
      expect(route.outlets).toHaveLength(layout==="dual"?2:1);
      for(const outlet of route.outlets) {
        expect(outlet.smoke).toEqual([outlet.x,outlet.y]);
        expect(outlet.dy).toBeLessThan(0);
        expect(outlet.flame).toBeNull();
      }
    }
  expect(keys.size).toBe(150);
  expect(exhaustRoute({pipe:2})).toBe(exhaustRoute({body:{layout:"side"}}));
});
it("isolates caliper colour changes from shell textures and wheel selections",()=>{
  const red={body:{calipers:"red"}} as const;
  expect(bodyTextureKey(model,red)).toBe(bodyTextureKey(model,{}));
  for(const axle of ["front","rear"] as const) {
    expect(wheelTextureKey(model,axle,red)).not.toBe(wheelTextureKey(model,axle,{}));
    expect(wheelTextureKey(model,axle,red)).toBe(wheelTextureKey(model,axle,{body:{...red.body,hood:"scoop"}}));
  }
});
