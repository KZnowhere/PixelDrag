import {describe,expect,it} from "vitest";
import {tracks,resolveTrack,type TrackId} from "./tracks";
import {dryStrip,resistanceN} from "../physics/resistance";
import {parkedVehicle,stockPhysics,stepVehicle} from "../physics/vehicle";
import {parkedPowertrain} from "../powertrain/assembly";
import {vehicleRegistry} from "../vehicles/catalog";
import {idleRace,synchronizeRace} from "./session";

describe("R04 track registry",()=>{
  it("defines exactly six immutable fictional tracks with finite valid road parameters",()=>{
    expect(tracks).toHaveLength(6);
    expect(new Set(tracks.map(t=>t.id)).size).toBe(6);
    expect(Object.isFrozen(tracks)).toBe(true);
    for(const t of tracks){
      expect(resolveTrack(t.id)).toBe(t);
      expect(Object.isFrozen(t)).toBe(true);
      expect(Object.isFrozen(t.road)).toBe(true);
      expect(t.road.surfaceC).toBe(t.trackTemperatureC);
      expect(t.road.grip).toBeGreaterThan(0);
      expect(resistanceN(30,1400,.65,t.road)).toBeGreaterThan(0);
    }
    expect(()=>resolveTrack("unknown" as TrackId)).toThrow(RangeError);
    expect(()=>resolveTrack("toString" as TrackId)).toThrow(RangeError);
  });
  it("preserves the original default dynamics exactly",()=>{
    const car=vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration("kairo-d300-ec-2026"));
    const setup=stockPhysics(car),v=parkedVehicle(20),p=parkedPowertrain(car);
    const driver={throttle:1,brake:0,clutch:0,shifts:[],automatic:false} as const;
    expect(stepVehicle(setup,v,p,driver,resolveTrack("professional").road,1/60))
      .toEqual(stepVehicle(setup,v,p,driver,dryStrip,1/60));
  });
  it("captures track and distance on awaitingLaunch, ignoring subsequent configuration arguments",()=>{
    const waiting=synchronizeRace(idleRace,{phase:"awaitingLaunch"},"mile","desert");
    expect(waiting).toEqual({phase:"awaitingLaunch",distanceId:"mile",trackId:"desert"});
    expect(synchronizeRace(waiting,{phase:"awaitingLaunch"},"quarter","professional")).toBe(waiting);
    expect(synchronizeRace(waiting,{phase:"invalid",reason:"pause",reactionMs:null},"quarter","professional"))
      .toMatchObject({phase:"invalid",trackId:"desert",distanceId:"mile"});
  });
  it("uses air density and rolling resistance independently in existing drag calculation",()=>{
    expect(resistanceN(60,1400,.65,{...dryStrip,airDensityKgM3:1})).toBeLessThan(resistanceN(60,1400,.65,dryStrip));
    expect(resistanceN(60,1400,.65,{...dryStrip,rollingCoefficient:.02})).toBeGreaterThan(resistanceN(60,1400,.65,dryStrip));
    expect(()=>resistanceN(60,1400,.65,{...dryStrip,surfaceC:NaN})).toThrow(RangeError);
  });
});
