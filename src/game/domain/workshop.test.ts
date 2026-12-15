import { active as selectedCar } from "./workshop";
import { it, expect } from "vitest";
import { vehicleRegistry as catalog } from "./vehicles/catalog";
import { emptyProgression, parseProgression } from "./progression";
import { dyno, fitted, quote, conversionPreview } from "./workshop";
const configuration = catalog.stockConfiguration("kairo-d300-ec-2026");
it("uses the existing fitment quote and installs AWD on both save and simulation", () => {
  const q = quote(configuration, { layout: "AWD" });
  expect(q.cost).toBeGreaterThan(0);
  expect(q.configuration.conversionParts).toContain("transferCase");
  expect(quote(q.configuration, { layout: "AWD" }).cost).toBe(0);
  expect(() => quote(configuration, { layout: "FWD" })).toThrow();
  const garage = parseProgression({
    ...emptyProgression(),
    vehicles: [{ configuration: q.configuration, id: "one", style: { paint: 4 } }],
    activeVehicleId: "one",
  });
  expect(fitted(configuration.vehicleId, garage).powertrain.drive.frontFraction).toBeGreaterThan(0);
  expect(garage.vehicles[0].style?.paint).toBe(4);
  expect(() =>
    parseProgression({ ...garage, vehicles: [{ id: "one", configuration, style: { paint: 100 } }] }),
  ).toThrow();
});
it("quotes only new conversion hardware and rejects conflicting parts",()=>{
 const car={configuration,id:"one"};
 expect(conversionPreview(car,{layout:"RWD"}).cost).toBe(0);
 const swap=conversionPreview(car,{layout:"AWD"});
 expect(swap.required).toContain("transferCase");
 expect(swap.after.frontMassFraction).not.toBe(swap.before.frontMassFraction);
 expect(()=>conversionPreview({...car,installed:["lock"]},{layout:"AWD"})).toThrow("Remove");
});
it("samples power at real torque points", () => {
  const result = dyno(catalog.getEngine(configuration.engineId));
  expect(result.hp).toBeGreaterThan(100);
  expect(result.curve[2].hp).toBeCloseTo((result.curve[2].torque * result.curve[2].rpm) / 7120.91, 1);
});
it("keeps two independently styled builds separate from loaners",async()=>{
 const { emptyProgression }=await import("./progression");
 const a={id:"one",configuration:{vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"},style:{paint:2}};
 const b={id:"two",configuration:configuration,style:{paint:3}};
 const p={...emptyProgression(),vehicles:[a,b],activeVehicleId:b.id};
 expect(selectedCar(p)).toEqual(b);
 expect(selectedCar(p,"prototype-rwd")).toEqual(a);
 expect(selectedCar(p,"prototype-fwd")).toBeUndefined();
});
it("calibrates actual pressure, torque ceiling and gearing and refuses invalid ECU maps", async () => {
  const { parseTune, calibrate } = await import("./tuning");
  const setup = fitted(configuration.vehicleId);
  const after = calibrate(setup, parseTune(configuration, { rear: 155, cap: 100, final: 4.2 }));
  expect(after.rearTire.pressureKpa).toEqual(155);
  expect(after.powertrain.transmission.finalDriveRatio).toEqual(4.2);
  expect(dyno(after.powertrain.engine, after.ecu).torque).toBe(100);
  expect(() => parseTune(configuration, { boost: 10000 })).toThrow();
  expect(() => parseTune(configuration, { split: 40 })).toThrow();
});
