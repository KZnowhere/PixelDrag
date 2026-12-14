import { installed, compatible, parts } from "./store";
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
export function active(p?: PlayerProgression, id?: string | null) {
  if (id === null) return undefined;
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
export function conversionPreview(car: OwnedVehicle, patch: Partial<VehicleConfiguration>) {
  const before = catalog.resolveConfiguration(car.configuration);
  const request = { ...patch };
  if (request.layout === before.drive.layout) delete request.layout;
  const q = quote(car.configuration, request);
  const after = catalog.resolveConfiguration(q.configuration);
  for (const id of car.installed ?? []) {
    const item = parts.find((p) => p.id === id);
    if (!item || !compatible(after.chassis, item, { ...car, configuration: q.configuration }))
      throw Error("Remove " + (item?.name ?? id) + " first");
  }
  return {
    ...q,
    required: q.configuration.conversionParts.filter((k) => !car.configuration.conversionParts?.includes(k)),
    before,
    after,
  };
}
export function dyno(engine: EngineDefinition, ecu = stockEcu(engine)) {
  const curve = Array.from({ length: 81 }, (_, i) => {
    const rpm = engine.idleRpm + ((ecu.revLimitRpm - engine.idleRpm) * i) / 80;
    const boost = manifoldTargetPa(engine, rpm, 1, ecu.boostTargetPa);
    const torque = Math.min(
      ecu.torqueLimitNm,
      torqueAtRpm(engine.torqueCurve, rpm) * chargeFactor(engine, ecu, rpm, boost),
    );
    return { rpm, torque, boost, hp: crankPowerW(torque, rpm) / wattsPerHorsepower };
  });
  return {
    curve,
    hp: Math.round(Math.max(...curve.map((v) => v.hp))),
    torque: Math.round(Math.max(...curve.map((v) => v.torque))),
  };
}
export function fitted(id: string, p?: PlayerProgression) {
  const car = active(p, id);
  const setup = stockPhysics(
    catalog.resolveConfiguration(car?.configuration ?? catalog.stockConfiguration(id)),
  );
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
  if (!car?.installed?.length) return setup;
  const has = (id: string) => car.installed!.includes(id);
  const { engine, drive, transmission } = setup.powertrain;
  const mult = (id: string, n: number) => (has(id) ? n : 1);
  const displacement = mult("bore", 1.06);
  const flow = mult("port", 1.04);
  const curve = engine.torqueCurve.map(([rpm, t]) => {
    const speed = rpm / engine.redlineRpm;
    return [
      rpm,
      t *
        displacement *
        flow *
        mult("cam", 0.92 + 0.17 * speed) *
        mult("pump", 1 + 0.045 * speed ** 3) *
        mult("header", 1 + 0.04 * Math.sin(Math.PI * speed)),
    ] as const;
  });
  const diff = drive.layout === "AWD" ? "centerDiff" : drive.layout === "FWD" ? "frontDiff" : "rearDiff";
  return {
    ...setup,
    suspension: {
      ...setup.suspension,
      maxBrakeTorqueNm: has("discs") ? 8200 : setup.suspension.maxBrakeTorqueNm,
    },
    powertrain: {
      ...setup.powertrain,
      massKg:
        setup.powertrain.massKg -
        (has("strip") ? 45 : 0) -
        (has("shaft") ? 3 : 0) +
        (has("n2o") ? 9 : 0) +
        (has("axles") ? 2 : 0),
      engine: {
        ...engine,
        torqueCurve: curve,
        displacementM3: engine.displacementM3 * displacement,
        inertiaKgM2: engine.inertiaKgM2 * mult("alloy", 0.92) * mult("rods", 0.95) * mult("crank", 0.88),
        throttleTimeS: engine.throttleTimeS * mult("jets", 0.8) * mult("ecu", 0.82),
        frictionNm: engine.frictionNm * mult("valve", 0.85),
        volumetricEfficiency: engine.volumetricEfficiency * mult("cooler", 1.07),
        coolingFactor: mult("rad", 1.6),
        induction: has("blower")
          ? ("supercharged" as const)
          : has("turbo")
            ? ("sequential-turbo" as const)
            : engine.induction,
        maxBoostPa: has("blower") ? 45000 : engine.maxBoostPa,
      },
      drive: {
        ...drive,
        [diff]: has("lsd") ? "limited-slip" : drive[diff],
        efficiency: drive.efficiency * mult("case", 1.03) * mult("lsd", 0.996),
        inertiaKgM2:
          drive.inertiaKgM2 *
          mult("shaft", 0.82) *
          mult("gold", 0.95) *
          mult("rose", 0.93) *
          mult("snow", 0.9),
        axleLimitNm: drive.axleLimitNm * mult("axles", 1.2),
      },
      transmission: {
        ...transmission,
        shiftTimeS: transmission.shiftTimeS * mult("clutch", 0.82),
        stallMultiplier: transmission.stallMultiplier + (has("stall") ? 0.25 : 0),
      },
    },
  };
}
