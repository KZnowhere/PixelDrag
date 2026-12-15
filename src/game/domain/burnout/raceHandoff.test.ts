import {describe,expect,it} from "vitest";
import {beginRaceHandoff,idleRaceHandoff,interruptRaceHandoff,resolveRaceHandoff} from "./raceHandoff";
import {startTree,stepTree} from "./tree";
import {idleBurnout,transitionBurnout} from "./session";
import {idleStaging} from "./staging";
import {parkedVehicle} from "../physics/vehicle";
import {parkedPowertrain} from "../powertrain/assembly";
import {dryStrip} from "../physics/resistance";
import {vehicleRegistry} from "../vehicles/catalog";
const configuration=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026");
const snapshot={configuration,road:dryStrip,burnout:transitionBurnout(transitionBurnout(idleBurnout,"prepare"),"skip"),
  staging:{...idleStaging,phase:"ready" as const,originM:5},tick:500,
  vehicle:{...parkedVehicle(20),distanceM:6},powertrain:parkedPowertrain(vehicleRegistry.resolveConfiguration(configuration))};
const waiting=beginRaceHandoff(idleRaceHandoff);
const treeAt=(ticks:number)=>{let t=startTree("pro");for(let i=0;i<ticks;i++)t=stepTree(t,.7,.7,true);return t;};
describe("B08 handoff contract",()=>{
  it("captures the exact boundary snapshot and fractional departure time without resetting",()=>{
    const tree=stepTree(treeAt(60),.9,1,true);
    const handoff=resolveRaceHandoff(waiting,tree,snapshot);
    expect(handoff.phase).toBe("active");
    if(handoff.phase!=="active")throw Error("Missing handoff");
    const {start}=handoff;
    expect(start.vehicle).toBe(snapshot.vehicle);expect(start.powertrain).toBe(snapshot.powertrain);
    expect(start.burnout).toBe(snapshot.burnout);expect(start.configuration).toBe(configuration);
    expect(start.road).toBe(dryStrip);expect(start.startBeamM).toBeCloseTo(5.95);
    expect(start.distanceAfterBeamM).toBeCloseTo(.05);
    expect(start.departureElapsedMs-start.greenElapsedMs).toBeCloseTo(tree.reactionMs!);
    expect(start.snapshotElapsedMs-start.departureElapsedMs).toBeCloseTo(1000/120);
    expect(Object.isFrozen(start)).toBe(true);
    expect(resolveRaceHandoff(handoff,tree,snapshot)).toBe(handoff);
  });
  it("never creates a valid payload for red light or cancelled tree",()=>{
    const red=stepTree(treeAt(20),.9,1,true);
    expect(resolveRaceHandoff(waiting,red,snapshot)).toEqual({phase:"invalid",reason:"falseStart",reactionMs:red.reactionMs});
    const cancelled=stepTree(treeAt(20),.7,.7,false);
    expect(resolveRaceHandoff(waiting,cancelled,snapshot)).toMatchObject({phase:"invalid",reason:"invalidGear",reactionMs:null});
    expect(resolveRaceHandoff(idleRaceHandoff,red,snapshot)).toBe(idleRaceHandoff);
  });
  it("rejects invalid boundary snapshots and preserves terminal state",()=>{
    const tree=stepTree(treeAt(60),.9,1,true);
    expect(resolveRaceHandoff(waiting,tree,{...snapshot,vehicle:parkedVehicle(20)}).phase).toBe("invalid");
    expect(resolveRaceHandoff(waiting,tree,{...snapshot,burnout:idleBurnout}).phase).toBe("invalid");
    const active=resolveRaceHandoff(waiting,tree,snapshot);
    const stopped=interruptRaceHandoff(active,"pause");
    expect(stopped).toMatchObject({phase:"stopped",reason:"pause"});
    expect(interruptRaceHandoff(stopped,"visibility")).toBe(stopped);
    expect(beginRaceHandoff(stopped)).toBe(stopped);
  });
  it("does not hand off while green or waiting; interruption has no RT",()=>{
    expect(resolveRaceHandoff(waiting,treeAt(54),snapshot)).toBe(waiting);
    expect(interruptRaceHandoff(waiting,"frameDelay")).toEqual({phase:"invalid",reason:"frameDelay",reactionMs:null});
  });
});
