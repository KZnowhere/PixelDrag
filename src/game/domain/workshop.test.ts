import {it,expect} from "vitest";
import {vehicleRegistry as catalog} from "./vehicles/catalog";
import {emptyProgression,parseProgression} from "./progression";
import {dyno,fitted,quote} from "./workshop";
const configuration=catalog.stockConfiguration("prototype-rwd");
it("uses the existing fitment quote and installs AWD on both save and simulation",()=>{
 const q=quote(configuration,{layout:"AWD"});
 expect(q.cost).toBeGreaterThan(0);
 expect(q.configuration.conversionParts).toContain("transferCase");
 expect(quote(q.configuration,{layout:"AWD"}).cost).toBe(0);
 expect(()=>quote(configuration,{layout:"FWD"})).toThrow();
 const garage=parseProgression({...emptyProgression(),vehicles:[{configuration:q.configuration,id:"one",style:{paint:4}}],activeVehicleId:"one"});
 expect(fitted(configuration.vehicleId,garage).powertrain.drive.frontFraction).toBeGreaterThan(0);
 expect(garage.vehicles[0].style?.paint).toBe(4);
 expect(()=>parseProgression({...garage,vehicles:[{id:"one",configuration,style:{paint:100}}]})).toThrow();
});
it("samples power at real torque points",()=>{
 const result=dyno(catalog.getEngine(configuration.engineId));
 expect(result.hp).toBeGreaterThan(100);
 expect(result.curve[2].hp).toBeCloseTo(result.curve[2].torque*result.curve[2].rpm/7120.91,1);
});
