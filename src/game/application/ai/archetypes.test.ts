import {builds} from "../ownedRuntime.testSupport";
import {describe,expect,it} from "vitest";
import {archetypes,archetypePool,resolveArchetype,tuneArchetype,type ArchetypeId} from "../../domain/ai/archetypes";
import {difficulties,difficultyConstraints,difficultyPlan} from "../../domain/ai/difficulty";
import {createDifficultyOpponent} from "./difficultyOpponent";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {raceDistances} from "../../domain/racing/distances";
const request={raceId:"archetype-test",slot:0,seed:42};
const examples=[["fwd-sleeper",0],["awd-launch",2],["rwd-muscle",0],
  ["diesel-truck",4],["lightweight-drag",0],["high-power-drag",0]] as const;
const vehicleId="kairo-d300-ec-2026";

describe("AI06 opponent archetypes and driver tuning",()=>{
  it("defines the six canonical immutable archetypes with release-filtered pools",()=>{
    expect(archetypes.map(a=>a.id)).toEqual(examples.map(([id])=>id));
    expect(Object.isFrozen(archetypes)).toBe(true);
    for(const a of archetypes){
      expect(Object.isFrozen(a)).toBe(true);
      expect(archetypePool(a.id,{})).toHaveLength(a.id==="diesel-truck"?1:0);
    }
    expect(()=>resolveArchetype("bad" as ArchetypeId)).toThrow(RangeError);
  });
  it.each(examples)("generates %s with a compatible real build and calibrated policies",(id,count)=>{
    expect(archetypePool(id,{},builds)).toHaveLength(count);
    if(!count){
      expect(()=>createDifficultyOpponent({...request,configurations:builds},7,"desert","quarter","pro",id)).toThrow(/No eligible/);
      return;
    }
    const a=createDifficultyOpponent({...request,configurations:builds,constraints:{vehicleIds:[vehicleId]}},7,"desert","quarter","pro",id);
    const b=createDifficultyOpponent({...request,configurations:builds,constraints:{vehicleIds:[vehicleId]}},7,"desert","quarter","pro",id);
    expect(a.definition).toEqual(b.definition);expect(a.plan).toEqual(b.plan);
    expect(a.archetype?.id).toBe(id);
    expect(a.definition.configuration.vehicleId).toBe(vehicleId);
    const car=vehicleRegistry.resolveConfiguration(a.definition.configuration);
    const base=difficultyPlan(7,a.definition.driverSeed,car.engine.redlineRpm);
    expect(a.plan).toEqual(tuneArchetype(base,id,a.definition.configuration));
    expect(a.plan.launch.rpmFraction).not.toBe(base.launch.rpmFraction);
    expect(a.plan.launch.reactionDelayTicks).toBe(base.launch.reactionDelayTicks);
    expect(a.plan.profile.rewardMultiplier).toBe(base.profile.rewardMultiplier);
    expect(a.launch.plan.targetRpm).toBe(Math.round(car.engine.redlineRpm*a.plan.launch.rpmFraction!));
    expect(a.participant.initial.powertrain).toEqual(b.participant.initial.powertrain);
  });
  it("applies skill-weighted tuning, not artificial vehicle stats",()=>{
    const c=vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"),car=vehicleRegistry.resolveConfiguration(c);
    const low=difficultyPlan(1,1,car.engine.redlineRpm),high=difficultyPlan(7,1,car.engine.redlineRpm);
    const a=tuneArchetype(low,"diesel-truck",c),b=tuneArchetype(high,"diesel-truck",c);
    expect(Math.abs(a.launch.rpmFraction!-low.launch.rpmFraction!)).toBeLessThan(Math.abs(b.launch.rpmFraction!-high.launch.rpmFraction!));
    const plain=createDifficultyOpponent({...request,constraints:{vehicleIds:["kairo-d300-ec-2026"]}},7,"desert","quarter","pro");
    const styled=createDifficultyOpponent({...request,constraints:{vehicleIds:["kairo-d300-ec-2026"]}},7,"desert","quarter","pro","diesel-truck");
    expect(styled.definition).toEqual(plain.definition);
    expect(styled.participant.initial).toEqual(plain.participant.initial);
    expect(styled.launch.plan.targetRpm).not.toBe(plain.launch.plan.targetRpm);
    expect(styled.shift.points).not.toEqual(plain.shift.points);
  });
  it("intersects difficulty and archetype filters, with explicit no-match errors",()=>{
    for(const level of difficulties)for(const a of archetypes){
      const pool=archetypePool(a.id,difficultyConstraints(level.level));
      for(const v of pool)expect(level.vehicleIds).toContain(v.configuration.vehicleId);
    }
    expect(archetypePool("high-power-drag",difficultyConstraints(1,{vehicleIds:[]}))).toEqual([]);
    expect(()=>createDifficultyOpponent({...request,constraints:{vehicleIds:[]}},1,"professional","quarter","pro","high-power-drag")).toThrow(/No eligible/);
    expect(()=>createDifficultyOpponent({...request,constraints:{drivetrains:["FWD"]}},7,"professional","quarter","pro","awd-launch")).toThrow(/No eligible/);
    expect(()=>archetypePool("fwd-sleeper",{},[{...vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"),engineId:"missing"}])).toThrow(RangeError);
  });
  it("supports only fitment-validated explicit conversions under the difficulty ceiling",()=>{
    const config={...vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"),transmissionId:"kd4-drag",conversionParts:["gearboxMount"] as const};
    expect(archetypePool("diesel-truck",difficultyConstraints(1),[config])).toEqual([]);
    const a=createDifficultyOpponent({...request,configurations:[config]},2,"professional","quarter","pro","diesel-truck");
    expect(a.definition.conversionCost).toBe(600);
    expect(a.definition.configuration.transmissionId).toBe("kd4-drag");
    expect(a.participant.observe(a.participant.initial).forwardGears).toBe(4);
  });
  it.each(examples)("drives a physical %s launch and quarter-mile without state overrides",(id,count)=>{
    expect(archetypePool(id,{},builds)).toHaveLength(count);
    if(!count){
      expect(()=>createDifficultyOpponent({...request,configurations:builds},7,"desert","quarter","pro",id)).toThrow(/No eligible/);
      return;
    }
    const a=createDifficultyOpponent({...request,configurations:builds,constraints:{vehicleIds:[vehicleId]}},7,"desert","quarter","pro",id);
    let s=a.launch.initial;
    for(let i=0;i<2700&&s.phase!=="launched"&&s.phase!=="invalid";i++)s=a.launch.step(s);
    expect(s.phase).toBe("launched");
    if(s.handoff.phase!=="active")throw Error("No launch");
    const start=s.handoff.start;
    let state=s.participant;
    for(let i=0;i<10800&&state.vehicle.distanceM-start.startBeamM<raceDistances.quarter;i++)
      state=a.participant.step(state,a.shift.policy,{phase:"racing",treePhase:"launched"});
    expect(state.vehicle.distanceM-start.startBeamM).toBeGreaterThanOrEqual(raceDistances.quarter);
    expect(state.powertrain.engine.condition).toBe(1);
  });
});
