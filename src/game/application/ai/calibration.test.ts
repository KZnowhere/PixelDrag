import {describe,expect,it} from "vitest";
import { createCatalogAvailability } from "../../domain/vehicles/availability";
import {runCalibrationTrial,summarizeCalibration,type CalibrationCase} from "./calibration";
import {difficulties} from "../../domain/ai/difficulty";
import {createAiParticipant} from "./participant";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import { ownedRuntime as createGameRuntime } from "../ownedRuntime.testSupport";
import {STEP_MS} from "../clock";
import type {DriverPolicy} from "../../domain/ai/driver";

const scenarios:readonly CalibrationCase[]=[
  {vehicleId:"kairo-d300-ec-2026",trackId:"professional",distanceId:"quarter"},
  {vehicleId:"kairo-d300-ec-2026",trackId:"airport",distanceId:"half"},
  {vehicleId:"kairo-d300-ec-2026",trackId:"desert",distanceId:"mile"},
];
const seeds=[0,42,2026];
describe("AI08 controlled difficulty calibration",()=>{
  it.each(scenarios)("measures all seven skills on $vehicleId / $trackId / $distanceId",c=>{
    const samples=difficulties.flatMap(d=>seeds.map(seed=>runCalibrationTrial(c,d.level,seed)));
    const stats=summarizeCalibration(samples);
    console.log("AI08_CALIBRATION "+JSON.stringify({scenario:c,stats}));
    expect(samples).toHaveLength(21);
    expect(samples.every(s=>s.phase==="finished")).toBe(true);
    for(const s of samples){
      expect(s.rtMs).toBeGreaterThanOrEqual(0);
      expect(s.etMs).toBeGreaterThan(0);
      expect(s.totalMs).toBeCloseTo(s.rtMs!+s.etMs!,6);
      expect(s.trapMps).toBeGreaterThan(0);
    }
    // Endpoint skill separation is required; adjacent levels may overlap.
    expect(stats[6].medianRtMs!).toBeLessThan(stats[0].medianRtMs!);
    expect(stats[6].medianTotalMs!).toBeLessThan(stats[0].medianTotalMs!);
    expect(runCalibrationTrial(c,4,42)).toEqual(samples.find(s=>s.level===4&&s.seed===42));
  },60000);
  it("does not invent times for empty groups or failed trials",()=>{
    const stats=summarizeCalibration([{level:1,seed:0,phase:"invalid",rtMs:-10,etMs:null,totalMs:null,trapMps:null}]);
    expect(stats[0]).toMatchObject({attempts:1,finished:0,medianRtMs:null,medianTotalMs:null,spreadMs:null});
    expect(stats[1]).toMatchObject({attempts:0,finished:0,medianEtMs:null});
  });
});
const policy:DriverPolicy=({tick})=>({throttle:tick>=60?1:0,brake:0,clutch:tick<60?1:0,shifts:tick===0?["shiftUp"]:[]});
describe("AI08 identical physical rules",()=>{
  it.each(vehicleRegistry.listVehicles().map(v=>v.id))("matches the player at each tick for %s",id=>{
    const config=vehicleRegistry.stockConfiguration(id),ai=createAiParticipant(config,"industrial","mile",0);
    const player=createGameRuntime(console.error,"retain",createCatalogAvailability([id]));player.selectVehicle(id);player.configureTrack("industrial");player.configureRaceDistance("mile");player.start();
    let s=ai.initial;player.input.keyDown("Space");player.input.keyDown("KeyE");
    for(let i=0;i<240;i++){
      if(i===1)player.input.keyUp("KeyE");
      if(i===60){player.input.keyUp("Space");player.input.keyDown("KeyW");}
      s=ai.step(s,policy);player.advance(STEP_MS);
      expect(s.vehicle).toEqual(player.getSnapshot().vehicle);
      expect(s.powertrain).toEqual(player.getSnapshot().powertrain);
    }
  });
});
