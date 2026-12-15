import { expect, it } from "vitest";
import { rimSelection, selectRims, wheelCatalog } from "../../../domain/parts/wheels";
import { manifests } from "../manifest";
import { rimStep } from "../motion";
import { bodyTextureKey, showcaseKey, wheelFrame, wheelPlacement, wheelTextureKey } from "../visualLayout";
import { rimRadius } from ".";

it("keys only the edited axle and keeps both grids inside their own tire", () => {
  for (const model of Object.values(manifests)) for (const w of wheelCatalog) {
    const base = { wheel:2, compound:2, frontCompound:3, offset:1 };
    const both = { ...base, rims:selectRims({}, "both", rimSelection(w.id)) };
    const rear = { ...base, rims:selectRims(both.rims,"rear",rimSelection(w.id,"metallic-red","plus")) };
    expect(bodyTextureKey(model,base)).toBe(bodyTextureKey(model,rear));
    expect(showcaseKey(model,both,false)).not.toBe(showcaseKey(model,rear,false));
    expect(wheelTextureKey(model,"front",both)).toBe(wheelTextureKey(model,"front",rear));
    expect(wheelTextureKey(model,"rear",both)).not.toBe(wheelTextureKey(model,"rear",rear));
    for (const axle of ["front","rear"] as const) {
      const tire = model[axle].radius;
      const r = rimRadius(rear.rims[axle]!,tire,tire-2);
      expect(r).toBeLessThanOrEqual(tire-2);
      expect(wheelPlacement(model,axle).x + tire).toBe(model[axle].center.x);
    }
  }
});
it("tracks signed axle speed and deceleration without reversing at 30 Hz", () => {
  let phase = 0;
  expect(rimStep(2,0,1/60)).toBe(2);
  expect(rimStep(0,-2,1/60)).toBeCloseTo(-2/60);
  for (const omega of [1,5,30,200,900,30,4,1,0]) {
    const start = phase;
    for (let i=0;i<30;i++) {
      const next = rimStep(rimStep(phase,omega,1/60),omega,1/60);
      expect((wheelFrame(next)-wheelFrame(phase)+48)%48).toBeLessThanOrEqual(2);
      phase = next;
    }
    expect(start===phase).toBe(omega===0);
  }
});
