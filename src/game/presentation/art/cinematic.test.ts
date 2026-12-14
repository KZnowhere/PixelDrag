import {it,expect} from "vitest";
import {cinematicFraming as frame,runoffSound as sound,ease} from "./cinematic";
it("preserves racing and crossing projection and eases into a bounded cinematic in both orientations",()=>{
  for(const [w,h] of [[270,400],[1100,230]])for(const rival of [true,false]){
    const before=frame(null,70,w,h,rival,true);
    expect(frame(0,70,w,h,rival,true)).toEqual(before);
    const mid=frame(30,70,w,h,rival,true),end=frame(60,70,w,h,rival,true);
    expect(mid.nose).toBeGreaterThan(before.nose);expect(mid.nose).toBeLessThan(end.nose);
    expect(mid.scale).toBeLessThan(before.scale);expect(mid.scale).toBeGreaterThan(end.scale);
    expect(end.nose).toBeLessThan(w*.75);expect(end.scale).toBeGreaterThan(0);
    expect(frame(60,70,w,h,rival,false)).toEqual(before);
  }
});
it("bounds the fixed-clock easing",()=>{expect(ease(-1)).toBe(0);expect(ease(.5)).toBe(.5);expect(ease(100)).toBe(1)});
it("attenuates the engine and rolling/brake layers with speed; silence on completed motion",()=>{
  expect(sound(null,70,70,0,false)).toEqual({engine:1,road:0,brake:0});
  expect(sound(0,70,70,0,false)).toEqual({engine:1,road:0,brake:0});
  const a=sound(45,70,70,.5,false),b=sound(90,10,70,.5,false);
  expect(a.engine).toBeGreaterThan(b.engine);expect(a.road).toBeGreaterThan(b.road);expect(a.brake).toBeGreaterThan(b.brake);
  expect(sound(90,0,70,1,true)).toEqual({engine:0,road:0,brake:0});
});
