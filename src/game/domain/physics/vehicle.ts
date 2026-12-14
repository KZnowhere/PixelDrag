import { axleGripLimitNm } from "../powertrain/drivetrain";
import { stepPowertrain, type Pedals, type Powertrain, type PowertrainState } from "../powertrain/assembly";
import type { EngineInput } from "../powertrain/engine";
import { advanceMotion, advanceBrakingMotion, stationary, type Motion } from "./longitudinal";
import { axleLoads, gravityMps2 } from "./loads";
import { resistanceN, type Road } from "./resistance";
import { axleBrakes, levelPitch, roadSuspension, stepSuspension, type Pitch, type Suspension } from "./suspension";
import { coldAxle, contactPatch, gripCoefficient, radiusM, type AxleState, type Tire } from "./tire";

export interface PhysicsSetup {
  readonly shiftTarget?:number;
  readonly boostByGear?:readonly number[];
  readonly traction?:number;
  readonly powertrain: Powertrain;
  readonly frontTire: Tire;
  readonly rearTire: Tire;
  readonly suspension: Suspension;
}
export interface PhysicsState extends Motion {
  readonly front: AxleState;
  readonly rear: AxleState;
  readonly pitch: Pitch;
}
export function stockPhysics(powertrain: Powertrain): PhysicsSetup {
  // Reconstruct the catalog's effective radius with a 16-inch stock rim.
  const tire = (radius: number, widthMm: number): Tire => ({
    compound: "street", widthMm, rimInches: 16, aspectRatio: (radius - .2032) / (widthMm / 1000), pressureKpa: 205,
  });
  const { factoryTire, suspension, frontTireRadiusM, rearTireRadiusM } = powertrain.chassis;
  return {
    powertrain, frontTire: factoryTire ?? tire(frontTireRadiusM, 215),
    rearTire: factoryTire ?? tire(rearTireRadiusM, 235), suspension: suspension ?? roadSuspension,
  };
}
export function parkedVehicle(ambientC: number): PhysicsState {
  return Object.freeze({ ...stationary, front: Object.freeze(coldAxle(ambientC)), rear: Object.freeze(coldAxle(ambientC)), pitch: levelPitch });
}
export interface DriverInput extends Pedals {
  readonly automatic: boolean;
  /** Shutdown-area-only forward rest constraint, enabled with disconnected drive and brakes. */
  readonly stopAtRest?: boolean;
  readonly handling?: "arcade" | "simulation";
  readonly holdAxle?: "front" | "rear";
  readonly brakeAxles?: "front" | "rear" | "both";
  readonly engineControls?: Omit<EngineInput, "throttle" | "loadNm">;
}

function integrateVehicle(setup: PhysicsSetup, vehicle: PhysicsState, previous: PowertrainState,
    input: DriverInput, road: Road, dt: number) {
  const car = setup.powertrain;
  const gate=setup.boostByGear?.[previous.gearbox.gear-1]??1;
  const ecu=input.engineControls?.ecu;
  if(setup.shiftTarget || (ecu && gate<1)){
    input={...input,engineControls:{...input.engineControls,shiftTarget:setup.shiftTarget,
      ecu:ecu&&gate<1?{...ecu,boostTargetPa:ecu.boostTargetPa*gate}:ecu}};
  }
  if(setup.traction&&vehicle.speedMps>1){
    const slip=Math.max(car.drive.frontFraction>0?vehicle.front.slip:0,car.drive.frontFraction<1?vehicle.rear.slip:0);
    if(slip>.15)input={...input,throttle:input.throttle*(1-setup.traction*Math.min(.85,slip-.15))};
  }
  const loads = axleLoads(car.massKg, car.frontMassFraction, car.chassis.wheelbaseM, car.chassis.centerOfGravityHeightM, vehicle.accelerationMps2);
  const powertrain = stepPowertrain(car, previous, input, vehicle.front.omega, vehicle.rear.omega,
    dt, input.automatic, { ambientC: road.ambientC, ...input.engineControls },
    car.transmission.roadSpeedSensor ? vehicle.speedMps / radiusM(setup.rearTire) : undefined);
  const brakes = axleBrakes(setup.suspension, input.brake, input.brakeAxles);
  const axle = (wheel: "front" | "rear", loadN: number, torqueNm: number) => {
    const front = wheel === "front";
    const tire = front ? setup.frontTire : setup.rearTire;
    const state = vehicle[wheel];
    const grip = road.grip * gripCoefficient(tire, state, loadN) * (input.handling === "arcade" ? 1.15 : 1);
    const radius = radiusM(tire);
    const wheelLimit = loadN * .5 * grip * radius;
    const gripN = axleGripLimitNm(front ? car.drive.frontDiff : car.drive.rearDiff, wheelLimit, wheelLimit) / radius;
    const drivenShare = front ? car.drive.frontFraction : 1 - car.drive.frontFraction;
    const inertia = 2.4 + car.drive.inertiaKgM2 * drivenShare;
    const brakeNm = (front ? brakes.frontNm : brakes.rearNm) + (input.holdAxle === wheel ? setup.suspension.maxBrakeTorqueNm : 0);
    return contactPatch(state, tire, vehicle.speedMps, car.massKg, inertia, torqueNm, brakeNm, gripN, road.ambientC, dt, road.surfaceC);
  };
  const front = axle("front", loads.frontN, powertrain.frontNm);
  const rear = axle("rear", loads.rearN, powertrain.rearNm);
  const resistance = resistanceN(vehicle.speedMps, car.massKg, car.chassis.dragCoefficient * car.chassis.frontalAreaM2, road);
  const integrateMotion = input.stopAtRest && input.throttle === 0 && input.clutch === 1 && input.brake > 0
    ? advanceBrakingMotion : advanceMotion;
  const motion = integrateMotion(vehicle, front.forceN + rear.forceN - resistance, car.massKg, dt);
  const transferN = (car.massKg * gravityMps2) * car.frontMassFraction - loads.frontN;
  const pitch = stepSuspension(setup.suspension, vehicle.pitch, transferN, car.massKg, dt);
  return { powertrain, vehicle: Object.freeze({ ...motion, front: Object.freeze(front.axle), rear: Object.freeze(rear.axle), pitch: Object.freeze(pitch) }) };
}


/** Integrate the stiff clutch and tire coupling in bounded substeps. Driver shift edges
 * are sampled once per outer tick. The simulation clock controls the outer step. */
export function stepVehicle(setup: PhysicsSetup, vehicle: PhysicsState, previous: PowertrainState,
    input: DriverInput, road: Road, dt: number) {
  if (!Number.isFinite(dt) || dt <= 0 || dt > .1) throw new RangeError("Invalid physics step");
  // Keep the viscous coupling stable in short gears. Its fastest mode depends
  // on wheel inertia reflected through the square of the total gear ratio.
  const { transmission: box, engine, drive } = setup.powertrain;
  let frequency = 240;
  if (box.couplingNmS) {
    const gear = Math.max(1, previous.gearbox.gear);
    const ratio = Math.max(box.forwardRatios[gear - 1], gear === 1 ? -box.reverseRatio : 0) * box.finalDriveRatio;
    const wheelInertia = 2.4 + drive.inertiaKgM2;
    const inverseInertia = 1 / engine.inertiaKgM2 + ratio ** 2 * box.stallMultiplier / wheelInertia;
    frequency = Math.min(4800, Math.max(frequency, box.couplingNmS * inverseInertia));
  }
  const count = Math.ceil(dt * frequency);
  let result = { vehicle, powertrain: previous };
  const held = input.shifts.length ? { ...input, shifts: [] } : input;
  for (let i = 0; i < count; i++) result = integrateVehicle(setup, result.vehicle, result.powertrain, i === 0 ? input : held, road, dt / count);
  return result;
}
