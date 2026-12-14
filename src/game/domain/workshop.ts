import { installed } from "./store";
import { vehicleRegistry as catalog } from "./vehicles/catalog";
import { applyConversion, conversionComponents, type ConversionComponent } from "./vehicles/fitment";
import type { VehicleConfiguration, EngineDefinition } from "./vehicles/definitions";
import { stockPhysics } from "./physics/vehicle";
import { crankPowerW, torqueAtRpm, wattsPerHorsepower } from "./powertrain/engine";
import { stockEcu, chargeFactor, manifoldTargetPa } from "./powertrain/induction";
import type { OwnedVehicle, PlayerProgression } from "./progression";

export const styleOptions = {
  paint: ["Mint", "Ice", "Ember", "Cherry", "Ocean", "Violet"],
  stripe: ["Clean", "Flash", "Club"],
  wing: ["None", "GT", "Lip"],
  kit: ["Stock", "Aero", "Sprint"],
  wheel: ["Silver", "Gold", "White", "Rose"],
  pipe: ["Steel", "Titanium"],
  cage: ["None", "Cross"],
  offset: ["Standard", "Wide"],
};
export type Style = Partial<Record<keyof typeof styleOptions, number>>;
export function parseStyle(value: unknown): Style {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid paint");
  for (const [k, v] of Object.entries(value)) {
    if (
      !Object.hasOwn(styleOptions, k) ||
      !Number.isInteger(v) ||
      v < 0 ||
      v >= styleOptions[k as keyof Style].length
    )
      throw new Error("Unknown trim");
  }
  return Object.freeze({ ...value });
}
export function active(p?: PlayerProgression, id?: string) {
  const chosen = p?.vehicles.find((v) => v.id === p.activeVehicleId);
  return !id || chosen?.configuration.vehicleId === id
    ? chosen
    : p?.vehicles.find((v) => v.configuration.vehicleId === id);
}
export function replace(p: PlayerProgression, car: OwnedVehicle) {
  if (!p.vehicles.some((v) => v.id === car.id)) throw new Error("Select an owned vehicle");
  return { ...p, activeVehicleId: car.id, vehicles: p.vehicles.map((v) => (v.id === car.id ? car : v)) };
}
export function quote(current: VehicleConfiguration, patch: Partial<VehicleConfiguration>) {
  const parts: ConversionComponent[] = [];
  const target = { ...current, ...patch };
  for (let i = 0; i <= Object.keys(conversionComponents).length; i++) {
    try {
      return applyConversion(current, Number.MAX_SAFE_INTEGER, target, catalog.resolveConfiguration, parts);
    } catch (e) {
      const name = e instanceof Error ? e.message.replace(/^Requires conversion component: /, "") : "";
      if (!Object.hasOwn(conversionComponents, name)) throw e;
      parts.push(name as ConversionComponent);
    }
  }
  throw new Error("Incompatible conversion");
}
export function dyno(engine: EngineDefinition, ecu = stockEcu(engine)) {
  const curve = Array.from({ length: 81 }, (_, i) => {
    const rpm = engine.idleRpm + ((ecu.revLimitRpm - engine.idleRpm) * i) / 80;
    const boost = manifoldTargetPa(engine, rpm, 1, ecu.boostTargetPa);
    const torque = Math.min(
      ecu.torqueLimitNm,
      torqueAtRpm(engine.torqueCurve, rpm) * chargeFactor(engine, ecu, rpm, boost),
    );
    return { rpm, torque, hp: crankPowerW(torque, rpm) / wattsPerHorsepower };
  });
  return {
    curve,
    hp: Math.round(Math.max(...curve.map((v) => v.hp))),
    torque: Math.round(Math.max(...curve.map((v) => v.torque))),
  };
}
export function fitted(id: string, p?: PlayerProgression) {
  const car = active(p, id);
  const setup = stockPhysics(catalog.resolveConfiguration(car?.configuration ?? catalog.stockConfiguration(id)));
  const tires = installed(car, "Tires"),
    springs = installed(car, "Springs");
  if (tires && tires.slot === "Tires") {
    // both axles retain catalog radii
    Object.assign(setup, {
      frontTire: { ...setup.frontTire, compound: tires.id },
      rearTire: { ...setup.rearTire, compound: tires.id },
    });
  }
  if (springs)
    Object.assign(setup, {
      suspension: { ...setup.suspension, springRateNm: springs.id === "rally" ? 70000 : 85000 },
    });
  return setup;
}
