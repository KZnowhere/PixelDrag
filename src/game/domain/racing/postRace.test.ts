import {describe,expect,it} from "vitest";
import {idlePostRace,synchronizePostRace as step,isPostRaceMotionActive as moving,
  arePostRaceResultsReady as ready,canPresentPostRaceSlip as slip} from "./postRace";

describe("FL02 independent post-race lifecycle",()=>{
  it("uses exact fixed-tick phase boundaries and immutable states",()=>{
    const f=step(idlePostRace,100,100,false);
    expect(f.phase).toBe("finishCrossed");expect(ready(f)).toBe(true);expect(moving(f)).toBe(true);
    expect(slip(f)).toBe(false);expect(Object.isFrozen(f)).toBe(true);
    const c=step(f,100,101,false);expect(c.phase).toBe("cinematic");expect(step(c,100,129,false)).toBe(c);
    const d=step(c,100,130,false);expect(d.phase).toBe("deceleration");expect(step(d,100,159,false)).toBe(d);
    const e=step(d,100,160,false);expect(e.phase).toBe("complete");expect(moving(e)).toBe(false);
    expect(slip(e)).toBe(true);expect(step(e,100,200,false)).toBe(e);
  });
  it("resolves result availability independently before or after motion ends",()=>{
    const f=step(idlePostRace,100,100,true);expect(ready(f)).toBe(false);
    const c=step(f,100,120,false);expect(ready(c)).toBe(true);expect(moving(c)).toBe(true);expect(slip(c)).toBe(false);
    const e=step(f,100,160,true);expect(moving(e)).toBe(false);expect(ready(e)).toBe(false);expect(slip(e)).toBe(false);
    const r=step(e,100,180,false);expect(slip(r)).toBe(true);expect(r.phase).toBe("complete");
  });
  it("does not restart interrupted motion and resets between runs",()=>{
    const f=step(idlePostRace,100,100,false),e=step(f,100,103,false,true);
    expect(slip(e)).toBe(true);expect(step(e,100,104,false)).toBe(e);
    expect(step(e,null,0,false)).toBe(idlePostRace);expect(step(idlePostRace,5,5,false).phase).toBe("finishCrossed");
  });
  it("rejects invalid ticks and changing finish identity without a reset",()=>{
    expect(()=>step(idlePostRace,5,4,false)).toThrow(RangeError);
    expect(()=>step(idlePostRace,5,NaN,false)).toThrow(RangeError);
    expect(()=>step(step(idlePostRace,100,100,false),101,102,false)).toThrow();
  });
  it("keeps non-finishes idle",()=>{
    expect(step(idlePostRace,null,40,true)).toBe(idlePostRace);
    expect(ready(idlePostRace)).toBe(false);expect(moving(idlePostRace)).toBe(false);expect(slip(idlePostRace)).toBe(false);
  });
});
