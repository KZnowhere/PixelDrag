import { describe,expect,it } from "vitest";
import { eligibleOpponentVehicles,generateOpponent,type OpponentRequest,type OpponentConstraints } from "./opponents";
import { vehicleRegistry,vehicleContent } from "../vehicles/catalog";
import { productionCatalog } from "../vehicles/availability";
import { retiredPrototypeIds } from "../vehicles/retiredIds";
const request:OpponentRequest={raceId:"race-001",slot:0,seed:0};
const model="kairo-d300-ec-2026", stock=vehicleRegistry.stockConfiguration(model);
const pkg=vehicleContent.getPackage(model)!;
const configs=[stock,...pkg.compatibleBuilds.map(b=>b.configuration)];
const auto=pkg.compatibleBuilds.find(b=>b.id==="drag-rwd")!.configuration;
const awd=pkg.compatibleBuilds.find(b=>b.id==="manual-awd")!.configuration;

describe("AI02 released vehicle generation",()=>{
  it("uses existing stock chassis and authoritative mechanical configuration",()=>{
    const pool=eligibleOpponentVehicles();
    expect(pool).toHaveLength(productionCatalog.listVehicles().length);
    for(const v of pool){
      const car=vehicleRegistry.resolveConfiguration(v.configuration);
      expect(v.massKg).toBe(car.massKg);expect(v.conversionCost).toBe(0);
      expect(v.configuration.engineId).toBe(car.chassis.stockEngineId);
      expect(v.configuration.transmissionId).toBe(car.chassis.stockTransmissionId);
      expect(Object.isFrozen(v.configuration.conversionParts)).toBe(true);
    }
    expect(Object.isFrozen(pool)).toBe(true);
  });
  it("replays generation deterministically and derives independent identities and builds",()=>{
    const first=generateOpponent(request);
    expect(generateOpponent(request)).toEqual(first);
    expect(first.id).toBe("race-001:ai:0");
    expect(generateOpponent({...request,slot:1}).id).toBe("race-001:ai:1");
    expect(generateOpponent({...request,raceId:"race-002"}).id).not.toBe(first.id);
    expect(generateOpponent({...request,slot:1}).driverSeed).not.toBe(first.driverSeed);
    expect(generateOpponent({...request,seed:1}).driverSeed).not.toBe(first.driverSeed);
    const choices=new Set(Array.from({length:100},(_,seed)=>JSON.stringify(generateOpponent({...request,seed,configurations:configs}).configuration)));
    expect(choices.size).toBe(configs.length);
  });
  it("uses canonical candidate ordering and deduplicates stock-equivalent entries",()=>{
    const repeated=[...configs].reverse().concat({...stock,layout:"RWD",conversionParts:[]});
    expect(eligibleOpponentVehicles({},repeated)).toHaveLength(configs.length);
    expect(generateOpponent({...request,configurations:configs})).toEqual(generateOpponent({...request,configurations:repeated}));
  });
  it("filters actual layout, fuel, category, allowlist and resolved mass",()=>{
    const actual=vehicleRegistry.resolveConfiguration(awd);
    const constraints:OpponentConstraints={vehicleIds:[model],drivetrains:["AWD"],fuels:["diesel"],categories:["diesel-truck"],maxMassKg:actual.massKg};
    expect(eligibleOpponentVehicles(constraints,[stock,awd])).toHaveLength(1);
    expect(generateOpponent({...request,constraints,configurations:[stock,awd]})).toMatchObject({drivetrain:"AWD",fuel:"diesel",configuration:{vehicleId:model}});
    expect(()=>generateOpponent({...request,configurations:[awd],constraints:{...constraints,maxMassKg:actual.massKg-.01}})).toThrow(/No eligible/);
    expect(eligibleOpponentVehicles({drivetrains:["FWD"]},configs)).toEqual([]);
    expect(eligibleOpponentVehicles({fuels:["petrol"]},configs)).toEqual([]);
  });
  it("supports explicit compatible conversions and existing kit/labor quote",()=>{
    const pool=eligibleOpponentVehicles({maxConversionCost:600},[auto]);
    expect(pool).toHaveLength(1);expect(pool[0].conversionCost).toBe(600);
    expect(pool[0].configuration.transmissionId).toBe("kd4-drag");
    expect(eligibleOpponentVehicles({maxConversionCost:599},[auto])).toEqual([]);
    expect(()=>generateOpponent({...request,configurations:[auto],constraints:{maxConversionCost:0}})).toThrow(/No eligible/);
  });
  it("rejects incompatible builds and excludes retired IDs without a hidden fallback",()=>{
    for(const invalid of [{...stock,engineId:"missing"},{...stock,engineId:"petrol-v8-turbo"},{...auto,conversionParts:[]},{...stock,layout:"FWD" as const}])
      expect(()=>generateOpponent({...request,configurations:[stock,invalid]})).toThrow(RangeError);
    const retired=retiredPrototypeIds.map(vehicleId=>({...stock,vehicleId}));
    expect(eligibleOpponentVehicles({},retired)).toEqual([]);
    expect(()=>generateOpponent({...request,configurations:retired})).toThrow(/No eligible/);
    expect(()=>generateOpponent({...request,configurations:[]})).toThrow(/No eligible/);
    expect(()=>generateOpponent({...request,constraints:{vehicleIds:[]}})).toThrow(/No eligible/);
  });
  it("copies configuration and components without accepting caller-supplied stats",()=>{
    const parts:["gearboxMount"]=["gearboxMount"];
    const source={...stock,transmissionId:"kd4-drag",conversionParts:parts,massKg:1};
    const result=generateOpponent({...request,configurations:[source]});
    parts.pop();source.transmissionId="missing";
    expect(result.configuration.transmissionId).toBe("kd4-drag");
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
