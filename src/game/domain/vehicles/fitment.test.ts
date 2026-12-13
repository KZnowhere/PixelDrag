import { expect, it } from "vitest";
import { vehicleRegistry as registry } from "./catalog";
import { applyConversion, type ConversionComponent } from "./fitment";
const kit: ConversionComponent[] = ["mounts", "gearboxMount", "differential", "axles", "driveshaft", "transferCase"];
it.each(["prototype-fwd", "prototype-rwd"])("converts %s to AWD only with compatible hardware and cash", id => {
  const current = { ...registry.stockConfiguration(id), paint: "copper" };
  const target = { ...current, layout: "AWD" as const };
  expect(() => applyConversion(current, 20000, target, registry.resolveConfiguration, kit.slice(0, -1))).toThrow(/transferCase/);
  expect(() => applyConversion(current, 1, target, registry.resolveConfiguration, kit)).toThrow(/funds/);
  const swapped = applyConversion(current, 20000, target, registry.resolveConfiguration, kit);
  const resolved = registry.resolveConfiguration(swapped.configuration);
  expect(resolved.drive.layout).toBe("AWD");
  expect(resolved.massKg).toBeGreaterThan(resolved.chassis.massKg);
  expect(swapped.configuration.paint).toBe("copper");
  expect(swapped.balance).toBe(20000-swapped.cost);
  expect(applyConversion(swapped.configuration, swapped.balance, target, registry.resolveConfiguration, kit).cost).toBe(0);
});
it("changes engine mass and balance and rejects incompatible swaps", () => {
  const car = registry.stockConfiguration("prototype-rwd");
  const result = registry.resolveConfiguration({ ...car, engineId: "petrol-v8-na", conversionParts: ["ecu"] });
  expect(result.massKg).toBe(1270);
  expect(result.frontMassFraction).toBeGreaterThan(result.chassis.frontMassFraction);
  expect(() => registry.resolveConfiguration({ ...car, engineId: "diesel-i4-turbo", conversionParts: ["ecu","adapter","mounts"] })).toThrow(/bay/);
  expect(() => registry.resolveConfiguration({ ...car, layout: "FWD" })).toThrow(/layout/);
  expect(() => registry.resolveConfiguration({ ...registry.stockConfiguration("apex-r"), transmissionId: "manual-6-sport", conversionParts: ["gearboxMount"] })).toThrow(/torque/);
});

it("requires thermal capacity and compatible orientation after a swap", () => {
  const car = registry.stockConfiguration("prototype-rwd");
  const turbo = { ...car, engineId: "petrol-v8-turbo", transmissionId: "dct-7", conversionParts: ["ecu", "gearboxMount"] as const };
  expect(() => registry.resolveConfiguration(turbo)).toThrow(/radiator/);
  expect(() => registry.resolveConfiguration({ ...turbo, conversionParts: [...turbo.conversionParts, "radiator"] })).toThrow(/cooling capacity/);
  const small = { ...car, engineId: "petrol-i4-na", conversionParts: ["mounts", "ecu", "adapter"] as const };
  expect(() => registry.resolveConfiguration(small)).toThrow(/orientationKit/);
  expect(registry.resolveConfiguration({ ...small, conversionParts: [...small.conversionParts, "orientationKit"] }).massKg).toBeLessThan(1250);
});
