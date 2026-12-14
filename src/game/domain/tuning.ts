import { turboSpec } from "./vehicles/dieselParts";
import { performancePartIds } from "./parts/mechanical";
import { vehicleRegistry } from "./vehicles/catalog";
import type { VehicleConfiguration } from "./vehicles/definitions";
import { stockEcu, validateEcu } from "./powertrain/induction";
import { launchRpmRange } from "./burnout/staging";
import type { PhysicsSetup } from "./physics/vehicle";
import type { Differential } from "./powertrain/drivetrain";

export type Tune = Readonly<Record<string, number>>;
export function ranges(config: VehicleConfiguration, nitrous = false, installed: readonly string[] = []) {
  const { engine, transmission, drive, chassis } = vehicleRegistry.resolveConfiguration(config);
  const ids = performancePartIds(installed);
  const { maxBoostPa } = turboSpec(engine, ids);
  const ratioStep = transmission.id === "kd6-manual" ? .001 : .01;
  const ecu = stockEcu(engine),
    launch = launchRpmRange(engine);
  const field = (
    key: string,
    label: string,
    unit: string,
    min: number,
    max: number,
    step: number,
    base: number,
  ) => ({ key, label, unit, min, max, step, base });
  return [
    field("rpm", "Engine · Redline", "rpm", engine.idleRpm + 500, engine.limiterRpm, 50, engine.limiterRpm),
    field("cap", "ECU · Torque cap", "Nm", 100, 4000, 20, 4000),
    ...(engine.maxBoostPa
      ? [field("boost", "Boost", "kPa", 0, maxBoostPa / 1000, 1, maxBoostPa / 1000)]
      : []),
    field("fuel", "Fuel · Lambda", "λ", 0.65, 2.2, 0.01, ecu.fuelLambda[0]),
    field("retard", "Ignition retard", "°", 0, 25, 1, 0),
    field("final", "Transmission · Final drive", "×", 2, 6, ratioStep, transmission.finalDriveRatio),
    field(
      "shift",
      "Automatic · Shift RPM",
      "rpm",
      engine.idleRpm + 500,
      engine.limiterRpm,
      1,
      Math.round(engine.redlineRpm * 0.96),
    ),
    ...transmission.forwardRatios.map((ratio, i) =>
      field(
        "gear" + i,
        "Gear " + (i + 1) + " · Ratio",
        "×",
        Math.ceil(ratio * 75) / 100,
        Math.floor(ratio * 125) / 100,
        ratioStep,
        ratio,
      ),
    ),
    ...(engine.maxBoostPa
      ? transmission.forwardRatios.map((_, i) =>
          field("gate" + i, "Gear " + (i + 1) + " · Boost limit", "%", 10, 100, 1, 100),
        )
      : []),
    field("height", "Ride height offset", "mm", -45, 30, 1, 0),
    field("tc", "Traction control", "%", 0, 100, 5, 0),
    ...(nitrous
      ? [
          field(
            "spray",
            "Nitrous activation",
            "rpm",
            engine.idleRpm + 500,
            engine.redlineRpm,
            1,
            Math.round(engine.redlineRpm * 0.5),
          ),
        ]
      : []),
    field("diff", "Differential", "", 0, 2, 1, ids.includes("lsd") || (drive.layout === "RWD" && drive.rearDiff === "limited-slip") ? 1 : 0),
    ...(drive.layout === "AWD"
      ? [field("split", "AWD · Front torque", "%", 5, 95, 1, Math.round(drive.frontFraction * 100))]
      : []),
    field("damping", "Suspension · Damping", "Ns/m", 2500, 8500, 100, chassis.suspension?.dampingNsM ?? 4700),
    field("front", "Front tires", "kPa", 140, 300, 5, 205),
    field("rear", "Rear tires", "kPa", 140, 300, 5, 205),
    field("launch", "Launch control", "rpm", launch.min, launch.max, 1, Math.round(engine.redlineRpm * 0.55)),
  ];
}
export function parseTune(config: VehicleConfiguration, value: unknown, nitrous = false, installed: readonly string[] = []): Tune {
  if (!value || Array.isArray(value) || typeof value !== "object") throw new Error("Invalid tune");
  const rules = ranges(config, nitrous, installed);
  for (const [k, v] of Object.entries(value)) {
    const rule = rules.find((r) => r.key === k);
    if (
      !rule ||
      !Number.isFinite(v) ||
      v < rule.min ||
      v > rule.max ||
      Math.abs(Math.round((v - rule.min) / rule.step) - (v - rule.min) / rule.step) > 1e-5
    )
      throw new Error("Incompatible tune");
  }
  const t = value as Tune;
  const gears = vehicleRegistry
    .getTransmission(config.transmissionId)
    .forwardRatios.map((v, i) => t["gear" + i] ?? v);
  if (gears.some((g, i) => i > 0 && g >= gears[i - 1])) throw Error("Ratios must decrease with each gear");
  if (t.shift && t.shift > (t.rpm ?? Infinity)) throw Error("Shift above rev limit");
  return Object.freeze({ ...value });
}
export function calibrate(setup: PhysicsSetup, tune: Tune = {}) {
  const { engine, drive, transmission } = setup.powertrain;
  const defaults = stockEcu(engine),
    fuel = tune.fuel ?? defaults.fuelLambda[0],
    retard = tune.retard ?? 0;
  const ecu = {
    ...defaults,
    revLimitRpm: tune.rpm ?? defaults.revLimitRpm,
    boostTargetPa: (tune.boost ?? defaults.boostTargetPa / 1000) * 1000,
    torqueLimitNm: tune.cap ?? defaults.torqueLimitNm,
    fuelLambda: [fuel, fuel, fuel] as const,
    ignitionRetardDeg: [retard, retard, retard] as const,
  };
  validateEcu(engine, ecu);
  const diff: Differential = (["open", "limited-slip", "locked"] as const)[tune.diff];
  const key = drive.layout === "AWD" ? "centerDiff" : drive.layout === "FWD" ? "frontDiff" : "rearDiff";
  const gearbox = {
    ...transmission,
    forwardRatios: transmission.forwardRatios.map((r, i) => tune["gear" + i] ?? r),
    finalDriveRatio: tune.final ?? transmission.finalDriveRatio,
  };
  return {
    ...setup,
    ecu,
    launch: tune.launch,
    shiftTarget: tune.shift,
    boostByGear: transmission.forwardRatios.map((_, i) => (tune["gate" + i] ?? 100) / 100),
    traction: (tune.tc ?? 0) / 100,
    spray: tune.spray ?? Math.round(engine.redlineRpm * 0.5),
    powertrain: {
      ...setup.powertrain,
      transmission: gearbox,
      chassis: {
        ...setup.powertrain.chassis,
        centerOfGravityHeightM: setup.powertrain.chassis.centerOfGravityHeightM + (tune.height ?? 0) / 1000,
      },
      drive: {
        ...drive,
        [key]: diff ?? drive[key],
        efficiency:
          drive.efficiency *
          (diff && diff !== drive[key] ? (diff === "locked" ? 0.985 : diff === "open" ? 1.004 : 0.995) : 1),
        frontFraction: tune.split === undefined ? drive.frontFraction : tune.split / 100,
      },
    },
    suspension: { ...setup.suspension, dampingNsM: tune.damping ?? setup.suspension.dampingNsM },
    frontTire: { ...setup.frontTire, pressureKpa: tune.front ?? setup.frontTire.pressureKpa },
    rearTire: { ...setup.rearTire, pressureKpa: tune.rear ?? setup.rearTire.pressureKpa },
  };
}
