import { expect, it } from "vitest";
import { vehicleRegistry as registry, vehicleContent } from "./catalog";
import { applyConversion, type ConversionComponent } from "./fitment";
const model="kairo-d300-ec-2026";
const stock=registry.stockConfiguration(model);
const kit: ConversionComponent[] = ["mounts", "gearboxMount", "differential", "axles", "driveshaft", "transferCase"];
it("converts the released manual truck to AWD only with compatible hardware and cash",()=>{
  const current={...stock,paint:"copper"}, target={...current,layout:"AWD" as const};
  expect(()=>applyConversion(current,20000,target,registry.resolveConfiguration,kit.slice(0,-1))).toThrow(/transferCase/);
  expect(()=>applyConversion(current,1,target,registry.resolveConfiguration,kit)).toThrow(/funds/);
  const swapped=applyConversion(current,20000,target,registry.resolveConfiguration,kit);
  const resolved=registry.resolveConfiguration(swapped.configuration);
  expect(resolved.drive.layout).toBe("AWD");
  expect(resolved.massKg).toBeGreaterThan(resolved.chassis.massKg);
  expect(swapped.configuration.paint).toBe("copper");
  expect(swapped.balance).toBe(20000-swapped.cost);
  expect(applyConversion(swapped.configuration,swapped.balance,target,registry.resolveConfiguration,kit).cost).toBe(0);
});
it("validates all explicitly supported mechanical configurations and rejects incompatible layouts",()=>{
  for(const build of vehicleContent.getPackage(model)!.compatibleBuilds)
    expect(registry.resolveConfiguration(build.configuration).chassis.id).toBe(model);
  expect(()=>registry.resolveConfiguration({...stock,layout:"FWD"})).toThrow(/layout/);
  expect(()=>registry.resolveConfiguration({...stock,transmissionId:"kd4-drag"})).toThrow(/gearboxMount/);
  expect(()=>registry.resolveConfiguration({...stock,engineId:"petrol-i4-na"})).toThrow();
});
// Existing component validation tests still cover all three drive layouts,
// orientation, cooling and torque constraints using isolated physics inputs.
