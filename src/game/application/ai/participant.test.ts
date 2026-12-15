import { builds, ownedGarage } from "../ownedRuntime.testSupport";
import {describe,expect,it} from "vitest";
import {createAiParticipant} from "./participant";
import { ownedRuntime as createGameRuntime } from "../ownedRuntime.testSupport";
import {STEP_MS} from "../clock";
import {vehicleRegistry} from "../../domain/vehicles/catalog";
import {neutralDriver,validateDriverCommand,decideDriver,type DriverPolicy} from "../../domain/ai/driver";
import {nextDriverRandom} from "../../domain/ai/random";
import type {Pedals} from "../../domain/powertrain/assembly";
const config=(id="kairo-d300-ec-2026")=>vehicleRegistry.stockConfiguration(id);
const scripted:DriverPolicy=({tick})=>({throttle:tick>=60?1:0,brake:0,clutch:tick<60?1:0,shifts:tick===0?["shiftUp"]:[]});

describe("AI01 driver architecture",()=>{
  it.each(builds)("matches player runtime exactly for %s on identical input and road",configuration=>{
    const ai=createAiParticipant(configuration,"airport","quarter",42);
    let state=ai.initial;
    const player=createGameRuntime();player.updateGarage(ownedGarage(configuration));player.configureTrack("airport");player.start();
    player.input.keyDown("Space");player.input.keyDown("KeyE");
    for(let i=0;i<240;i++){
      if(i===1)player.input.keyUp("KeyE");
      if(i===60){player.input.keyUp("Space");player.input.keyDown("KeyW");}
      state=ai.step(state,scripted);player.advance(STEP_MS);
      expect(state.vehicle).toEqual(player.getSnapshot().vehicle);
      expect(state.powertrain).toEqual(player.getSnapshot().powertrain);
    }
    expect(state.driver.tick).toBe(240);
    expect(state.vehicle.distanceM).toBeGreaterThan(0);
  });
  it("replays the same seed and commands deterministically, with independent driver state",()=>{
    const stochastic:DriverPolicy=(o,random)=>({...scripted(o,random),throttle:o.tick>=60?random:0});
    const run=(seed:number)=>{
      const driver=createAiParticipant(config(),"professional","half",seed);
      let s=driver.initial;
      for(let i=0;i<180;i++)s=driver.step(s,stochastic);
      return s;
    };
    expect(run(0)).toEqual(run(0));expect(run(0).vehicle).not.toEqual(run(1).vehicle);
    const a=createAiParticipant(config(),"professional","mile",0),b=createAiParticipant(config(),"professional","mile",0);
    expect(a.initial.vehicle).not.toBe(b.initial.vehicle);
    const advanced=a.step(a.initial,scripted);
    expect(b.initial.driver.tick).toBe(0);expect(a.initial.driver.tick).toBe(0);
    expect(advanced.driver.tick).toBe(1);
  });
  it("keeps observation immutable and policy output limited to valid pedals and one edge",()=>{
    const ai=createAiParticipant(config(),"desert","mile",123);
    const s=ai.initial;
    const shifts:["shiftUp"]=["shiftUp"];
    const policy:DriverPolicy=o=>{
      expect(Object.isFrozen(o)).toBe(true);
      expect(o).toMatchObject({tick:0,phase:"freeDrive",trackId:"desert",distanceId:"mile",frontTempC:38,engineTempC:38});
      return {throttle:0,brake:0,clutch:1,shifts,speedMps:9999,automatic:true,holdAxle:"rear"} as Pedals;
    };
    const after=ai.step(s,policy);
    shifts.pop();
    expect(after.lastInput).toEqual({throttle:0,brake:0,clutch:1,shifts:["shiftUp"]});
    expect(Object.isFrozen(after.lastInput?.shifts)).toBe(true);
    expect(after.vehicle.speedMps).not.toBe(9999);
    expect(s.driver.tick).toBe(0);
  });
  it.each([NaN,Infinity,-.1,1.1])("rejects invalid pedal %s before stepping",value=>{
    const ai=createAiParticipant(config(),"professional","quarter",1);
    expect(()=>ai.step(ai.initial,()=>({throttle:value,brake:0,clutch:0,shifts:[]}))).toThrow(RangeError);
    expect(ai.initial.driver.tick).toBe(0);expect(ai.initial.vehicle.distanceM).toBe(0);
  });
  it("rejects malformed or multiple edges, seed and tick mismatches",()=>{
    const base={throttle:0,brake:0,clutch:0,shifts:[]} as const;
    expect(()=>validateDriverCommand({...base,shifts:["shiftUp","shiftDown"]})).toThrow(RangeError);
    expect(()=>validateDriverCommand({...base,shifts:["teleport"]} as unknown as Pedals)).toThrow(RangeError);
    expect(()=>validateDriverCommand({...base,shifts:Array(1)})).toThrow(RangeError);
    for(const seed of [-1,2**32,NaN,1.2])expect(()=>nextDriverRandom(seed)).toThrow(RangeError);
    const ai=createAiParticipant(config(),"professional","quarter",0);
    expect(()=>decideDriver(ai.initial.driver,{...ai.observe(ai.initial),tick:1},neutralDriver)).toThrow(RangeError);
  });
  it("validates configuration and uses existing track/vehicle definitions",()=>{
    expect(()=>createAiParticipant({...config(),engineId:"missing"},"professional","quarter",1)).toThrow(RangeError);
    expect(()=>createAiParticipant(config(),"missing" as "professional","quarter",1)).toThrow(RangeError);
    const ai=createAiParticipant(config(),"professional","quarter",0);
    let state=ai.initial;
    for(let i=0;i<60;i++)state=ai.step(state,neutralDriver);
    expect(state.vehicle.distanceM).toBe(0);expect(state.powertrain.gearbox.gear).toBe(0);
    expect(state.driver.tick).toBe(60);
  });
  it("uses a reproducible unsigned random sequence within [0,1)",()=>{
    let seed=0;const values:number[]=[];
    for(let i=0;i<100;i++){const next=nextDriverRandom(seed);seed=next.seed;values.push(next.value);}
    expect(new Set(values).size).toBe(100);expect(values.every(v=>v>=0&&v<1)).toBe(true);
    expect(values[0]).toBe(nextDriverRandom(0).value);
  });
});
