import {describe,expect,it} from "vitest";
import {idlePostRace,synchronizePostRace as step,isPostRaceMotionActive as moving,
  arePostRaceResultsReady as ready,canPresentPostRaceSlip as slip} from "./postRace";
import {RUNOFF_MAX_TICKS} from "./runoff";
const rolling={atRest:false,travelM:0,remainingM:200};
const stopped={...rolling,atRest:true};

describe("FL02/FL03 independent post-race lifecycle",()=>{
  it("keeps motion active beyond the old cutoff and completes only at rest",()=>{
    const f=step(idlePostRace,100,100,false,rolling);
    expect(f.phase).toBe("finishCrossed");expect(ready(f)).toBe(true);expect(moving(f)).toBe(true);
    expect(slip(f)).toBe(false);expect(Object.isFrozen(f)).toBe(true);
    const c=step(f,100,101,false,rolling);expect(c.phase).toBe("cinematic");expect(step(c,100,129,false,rolling)).toBe(c);
    const d=step(c,100,130,false,rolling);expect(d.phase).toBe("deceleration");expect(step(d,100,160,false,rolling)).toBe(d);
    const e=step(d,100,400,false,stopped);expect(e).toMatchObject({phase:"complete",completionReason:"stopped"});
    expect(moving(e)).toBe(false);expect(slip(e)).toBe(true);expect(step(e,100,500,false,rolling)).toBe(e);
  });
  it("resolves result availability independently before or after motion ends",()=>{
    const f=step(idlePostRace,100,100,true,rolling);expect(ready(f)).toBe(false);
    const c=step(f,100,120,false,rolling);expect(ready(c)).toBe(true);expect(moving(c)).toBe(true);expect(slip(c)).toBe(false);
    const e=step(f,100,400,true,stopped);expect(moving(e)).toBe(false);expect(ready(e)).toBe(false);expect(slip(e)).toBe(false);
    const r=step(e,100,480,false,stopped);expect(slip(r)).toBe(true);expect(r.phase).toBe("complete");
  });
  it("extends the runway without changing the timing or prematurely completing",()=>{
    const f=step(idlePostRace,100,100,false,rolling);
    const d=step(f,100,300,false,{...rolling,travelM:350});
    expect(d).toMatchObject({phase:"deceleration",runoffLengthM:600,finishTick:100,completionReason:null});
    expect(step(d,100,301,false,rolling)).toBe(d);
  });
  it("distinguishes interruption and timeout from a physical stop and resets",()=>{
    const f=step(idlePostRace,100,100,false,rolling),e=step(f,100,103,false,rolling,true);
    expect(e).toMatchObject({phase:"complete",completionReason:"interrupted"});
    expect(step(e,100,104,false,rolling)).toBe(e);
    expect(step(f,100,100+RUNOFF_MAX_TICKS,false,rolling)).toMatchObject({phase:"complete",completionReason:"timeout"});
    expect(step(e,null,0,false,rolling)).toBe(idlePostRace);
    expect(step(idlePostRace,5,5,false,rolling).phase).toBe("finishCrossed");
  });
  it("rejects invalid ticks and changing finish identity without a reset",()=>{
    expect(()=>step(idlePostRace,5,4,false,rolling)).toThrow(RangeError);
    expect(()=>step(idlePostRace,5,NaN,false,rolling)).toThrow(RangeError);
    expect(()=>step(step(idlePostRace,100,100,false,rolling),101,102,false,rolling)).toThrow();
  });
  it("keeps non-finishes idle",()=>{
    expect(step(idlePostRace,null,40,true,rolling)).toBe(idlePostRace);
    expect(ready(idlePostRace)).toBe(false);expect(moving(idlePostRace)).toBe(false);expect(slip(idlePostRace)).toBe(false);
  });
});
