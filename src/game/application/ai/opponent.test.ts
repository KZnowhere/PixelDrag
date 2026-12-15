import {describe,expect,it} from "vitest";
import { createCatalogAvailability } from "../../domain/vehicles/availability";
import {createOpponent} from "./opponent";
import {createAiParticipant} from "./participant";
import { ownedRuntime as createGameRuntime } from "../ownedRuntime.testSupport";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import type {DriverPolicy} from "../../domain/ai/driver";
const request={raceId:"integration-1",slot:0,seed:42};
const policy:DriverPolicy=({tick},random)=>({throttle:tick>=60?random:0,brake:0,clutch:tick<60?1:0,shifts:tick===0?["shiftUp"]:[]});

describe("AI02 opponent instance",()=>{
  it.each(vehicleRegistry.listVehicles().map(v=>v.id))("creates and steps stock %s with the same AI01 physics adapter",vehicleId=>{
    const a=createOpponent({...request,constraints:{vehicleIds:[vehicleId]}},"desert","half",createCatalogAvailability([vehicleId]));
    const direct=createAiParticipant(a.definition.configuration,"desert","half",a.definition.driverSeed);
    expect(a.participant.initial).toEqual(direct.initial);
    let state=a.participant.initial,expected=direct.initial;
    for(let i=0;i<120;i++){state=a.participant.step(state,policy);expected=direct.step(expected,policy);}
    expect(state).toEqual(expected);
    expect(Number.isFinite(state.vehicle.distanceM)).toBe(true);
    expect(state.driver.tick).toBe(120);
  });
  it("keeps opponent instances independent and never mutates player progress or configuration",()=>{
    const game=createGameRuntime(),progress=game.getProgress(),player=game.getSnapshot();
    const constraints={vehicleIds:["kairo-d300-ec-2026"]};
    const a=createOpponent({...request,constraints},"airport","quarter");
    const b=createOpponent({...request,slot:1,constraints},"airport","quarter");
    expect(a.definition.id).not.toBe(b.definition.id);
    expect(a.participant.initial.vehicle).not.toBe(b.participant.initial.vehicle);
    const state=a.participant.step(a.participant.initial,policy);
    expect(state.driver.tick).toBe(1);expect(b.participant.initial.driver.tick).toBe(0);
    expect(game.getSnapshot()).toBe(player);expect(game.getProgress()).toEqual(progress);
  });
  it("uses a supplied valid conversion in actual participant observations",()=>{
    const a=createOpponent({...request,configurations:[{...vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"),transmissionId:"kd4-drag",conversionParts:["gearboxMount"]}]},"professional","mile");
    expect(a.definition.conversionCost).toBe(600);
    expect(a.participant.observe(a.participant.initial)).toMatchObject({forwardGears:4,frontDriveFraction:0,distanceId:"mile"});
    expect(()=>createOpponent(request,"bad" as "professional","mile")).toThrow(RangeError);
  });
});
