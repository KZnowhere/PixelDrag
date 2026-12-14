import { describe,expect,it } from "vitest";
import { eligibleOpponentVehicles,generateOpponent,type OpponentRequest,type OpponentConstraints } from "./opponents";
import { vehicleRegistry } from "../vehicles/catalog";
import { fixtureCatalog } from "../vehicles/availability";
import type { VehicleConfiguration } from "../vehicles/definitions";
const request:OpponentRequest={raceId:"race-001",slot:0,seed:0};
const stock=(id="prototype-fwd")=>vehicleRegistry.stockConfiguration(id);
const automatic:VehicleConfiguration={...stock(),transmissionId:"automatic-6",conversionParts:["gearboxMount"]};

describe("AI02 opponent vehicle generation",()=>{
  it("uses every existing stock chassis and authoritative mechanical configuration",()=>{
    const pool=eligibleOpponentVehicles();
    expect(pool).toHaveLength(fixtureCatalog.listVehicles().length);
    expect(new Set(pool.map(v=>v.drivetrain))).toEqual(new Set(["FWD","RWD","AWD"]));
    expect(new Set(pool.map(v=>v.fuel))).toEqual(new Set(["petrol","diesel"]));
    for(const v of pool){
      const car=vehicleRegistry.resolveConfiguration(v.configuration);
      expect(v.massKg).toBe(car.massKg);expect(v.conversionCost).toBe(0);
      expect(v.configuration.engineId).toBe(car.chassis.stockEngineId);
      expect(v.configuration.transmissionId).toBe(car.chassis.stockTransmissionId);
      expect(Object.isFrozen(v.configuration.conversionParts)).toBe(true);
    }
    expect(Object.isFrozen(pool)).toBe(true);
  });
  it("replays generation deterministically and derives distinct identities by race and slot",()=>{
    const first=generateOpponent(request);
    expect(generateOpponent(request)).toEqual(first);
    expect(first.id).toBe("race-001:ai:0");
    expect(generateOpponent({...request,slot:1}).id).toBe("race-001:ai:1");
    expect(generateOpponent({...request,raceId:"race-002"}).id).not.toBe(first.id);
    expect(generateOpponent({...request,slot:1}).driverSeed).not.toBe(first.driverSeed);
    expect(generateOpponent({...request,seed:1}).driverSeed).not.toBe(first.driverSeed);
    const choices=new Set(Array.from({length:100},(_,seed)=>generateOpponent({...request,seed}).configuration.vehicleId));
    expect(choices.size).toBeGreaterThan(3);
  });
  it("uses canonical candidate ordering and deduplicates stock-equivalent entries",()=>{
    const configs=[stock("prototype-rwd"),stock(),stock("prototype-awd-diesel")];
    const repeated=[...configs].reverse().concat({...stock(),layout:"FWD",conversionParts:[]});
    expect(eligibleOpponentVehicles({},repeated)).toHaveLength(3);
    expect(generateOpponent({...request,configurations:configs})).toEqual(generateOpponent({...request,configurations:repeated}));
  });
  it("filters by actual layout, fuel, category, allowlist and resolved mass",()=>{
    const constraints:OpponentConstraints={vehicleIds:["prototype-awd-diesel","prototype-rwd"],drivetrains:["AWD"],fuels:["diesel"],categories:["diesel-truck"],maxMassKg:2000};
    expect(eligibleOpponentVehicles(constraints)).toHaveLength(1);
    expect(generateOpponent({...request,constraints})).toMatchObject({drivetrain:"AWD",fuel:"diesel",configuration:{vehicleId:"prototype-awd-diesel"}});
    expect(()=>generateOpponent({...request,constraints:{...constraints,maxMassKg:1000}})).toThrow(/No eligible/);
  });
  it("supports explicit valid conversions and enforces only the existing kit/labor quote",()=>{
    const pool=eligibleOpponentVehicles({maxConversionCost:600},[automatic]);
    expect(pool).toHaveLength(1);expect(pool[0].conversionCost).toBe(600);
    expect(pool[0].configuration.transmissionId).toBe("automatic-6");
    expect(eligibleOpponentVehicles({maxConversionCost:599},[automatic])).toEqual([]);
    expect(()=>generateOpponent({...request,configurations:[automatic],constraints:{maxConversionCost:0}})).toThrow(/No eligible/);
  });
  it("filters converted drivetrain and mass rather than stock chassis attributes",()=>{
    const converted:VehicleConfiguration={...stock(),layout:"AWD",conversionParts:["mounts","differential","axles","driveshaft","gearboxMount","transferCase"]};
    const actual=vehicleRegistry.resolveConfiguration(converted);
    const pool=eligibleOpponentVehicles({drivetrains:["AWD"],maxMassKg:actual.massKg},[converted]);
    expect(pool[0]).toMatchObject({drivetrain:"AWD",massKg:actual.massKg});
    expect(eligibleOpponentVehicles({drivetrains:["FWD"]},[converted])).toEqual([]);
    expect(eligibleOpponentVehicles({maxMassKg:actual.massKg-.01},[converted])).toEqual([]);
  });
  it("rejects incompatible or unknown supplied builds without silently falling back",()=>{
    for(const invalid of [{...stock(),engineId:"missing"},{...stock(),engineId:"petrol-v8-turbo"},{...automatic,conversionParts:[]},{...stock(),layout:"RWD" as const}]){
      expect(()=>generateOpponent({...request,configurations:[stock(),invalid]})).toThrow(RangeError);
    }
    expect(()=>generateOpponent({...request,configurations:[]})).toThrow(/No eligible/);
    expect(()=>generateOpponent({...request,constraints:{vehicleIds:[]}})).toThrow(/No eligible/);
  });
  it("defensively copies configuration and components without adding caller-provided stats",()=>{
    const parts:["gearboxMount"]=["gearboxMount"];
    const source={...stock(),transmissionId:"automatic-6",conversionParts:parts,massKg:1};
    const result=generateOpponent({...request,configurations:[source]});
    parts.pop();source.transmissionId="missing";
    expect(result.configuration.transmissionId).toBe("automatic-6");
    expect(result.configuration.conversionParts).toEqual(["gearboxMount"]);
    expect(result.massKg).toBeGreaterThan(1);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.configuration)).toBe(true);
  });
  it.each([{raceId:""},{raceId:"a:b"},{slot:-1},{slot:1.5},{seed:-1},{seed:2**32}])("rejects invalid identity or seed %j",patch=>{
    expect(()=>generateOpponent({...request,...patch})).toThrow(RangeError);
  });
  it.each([{vehicleIds:["missing"]},{drivetrains:["RWD","fake"]},{categories:["fake"]},{fuels:["fake"]},{maxMassKg:NaN},{maxMassKg:0},{maxConversionCost:-1},{maxConversionCost:1.2}])("rejects invalid constraints %j",constraints=>{
    expect(()=>generateOpponent({...request,constraints:constraints as OpponentConstraints})).toThrow(RangeError);
  });
});
