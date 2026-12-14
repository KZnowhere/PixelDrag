import {describe,it,expect} from "vitest";
import {idlePostRace,synchronizePostRace,isAnyRunoffActive,interruptPostRace,canPresentPostRaceSlip} from "./postRace";
const moving={atRest:false,travelM:15,remainingM:500};
const resting={...moving,atRest:true};
describe("FL07 independent lanes",()=>{
  it("does not finish presentation when the player stops before the opponent",()=>{
    const p=synchronizePostRace(idlePostRace,20,100,false,resting);
    const ai=synchronizePostRace(idlePostRace,60,100,false,moving);
    expect(canPresentPostRaceSlip(p)).toBe(true);
    expect(isAnyRunoffActive(p,ai)).toBe(true);
    const end=synchronizePostRace(ai,60,200,false,resting);
    expect(isAnyRunoffActive(p,end)).toBe(false);
  });
  it("supports the opponent finishing first while the player is still racing",()=>{
    const ai=synchronizePostRace(idlePostRace,20,60,true,moving);
    expect(isAnyRunoffActive(idlePostRace,ai)).toBe(true);
    const stopped=synchronizePostRace(ai,20,200,true,resting);
    expect(stopped).toMatchObject({phase:"complete",resultsReady:false,completionReason:"stopped"});
    const resolved=synchronizePostRace(stopped,20,240,false,resting);
    expect(resolved).toMatchObject({phase:"complete",resultsReady:true,completionReason:"stopped"});
    expect(isAnyRunoffActive(idlePostRace,resolved)).toBe(false);
  });
  it("interrupts presentation without changing readiness or finish identity",()=>{
    const ai=synchronizePostRace(idlePostRace,20,60,false,moving);
    const stopped=interruptPostRace(ai);
    expect(stopped).toMatchObject({phase:"complete",finishTick:20,resultsReady:true,completionReason:"interrupted"});
    expect(interruptPostRace(stopped)).toBe(stopped);
    expect(interruptPostRace(idlePostRace)).toBe(idlePostRace);
  });
});
