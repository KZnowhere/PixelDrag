import type { VehicleCatalog } from "./definitions";
import { prototypeVehicle } from "../vehicle";

/** Fictional engineering fixtures, not real manufacturer specifications. */
export const prototypeCatalog: VehicleCatalog = {
  engines: [
    { id: "petrol-i4-na", name: "1.6 L I4 petrol", fuel: "petrol", layout: "inline", cylinders: 4, displacementM3: .0016, induction: "naturally-aspirated", idleRpm: 800, redlineRpm: 7000, limiterRpm: 7300,
      torqueCurve: [[800, 78], [2500, 131], [4800, 156], [6200, 141], [7300, 102]], inertiaKgM2: 0.17, frictionNm: 11,
      throttleTimeS: 0.12, compressionRatio: 10.5, volumetricEfficiency: 0.93, reliability: 0.95 },
    { id: "petrol-i6-turbo", name: "3.0 L I6 turbo petrol", fuel: "petrol", layout: "inline", cylinders: 6, displacementM3: .003, induction: "turbocharged", idleRpm: 800, redlineRpm: 7200, limiterRpm: 7500,
      torqueCurve: [[800, 110], [2500, 231], [4500, 278], [6500, 249], [7500, 208]], inertiaKgM2: 0.24, frictionNm: 18,
      throttleTimeS: 0.14, compressionRatio: 9.5, volumetricEfficiency: 0.95, reliability: 0.92 },
    { id: "diesel-i4-turbo", name: "2.8 L I4 turbo diesel", fuel: "diesel", layout: "inline", cylinders: 4, displacementM3: .0028, induction: "turbocharged", idleRpm: 750, redlineRpm: 4200, limiterRpm: 4500,
      torqueCurve: [[750, 160], [1600, 248], [2600, 270], [3800, 199], [4500, 135]], inertiaKgM2: 0.42, frictionNm: 28,
      throttleTimeS: 0.19, compressionRatio: 16.4, volumetricEfficiency: 0.88, reliability: 0.96 },
    { id: "petrol-v8-na", name: "5.0 L V8 petrol", fuel: "petrol", layout: "v", cylinders: 8, displacementM3: .005, induction: "naturally-aspirated", idleRpm: 750, redlineRpm: 6400, limiterRpm: 6700,
      torqueCurve: [[750, 180], [2400, 354], [4400, 468], [6000, 402], [6700, 314]], inertiaKgM2: 0.31, frictionNm: 23,
      throttleTimeS: 0.15, compressionRatio: 11.2, volumetricEfficiency: 0.96, reliability: 0.9 },
    { id: "petrol-v8-turbo", name: "4.0 L V8 turbo petrol", fuel: "petrol", layout: "v", cylinders: 8, displacementM3: .004, induction: "turbocharged", idleRpm: 850, redlineRpm: 7700, limiterRpm: 8000,
      torqueCurve: [[850, 144], [2800, 310], [4900, 386], [7200, 345], [8000, 292]], inertiaKgM2: 0.26, frictionNm: 19,
      throttleTimeS: 0.11, compressionRatio: 9.6, volumetricEfficiency: 0.98, reliability: 0.88 },
  ],
  transmissions: [
    { id: "manual-5-compact", name: "5-speed manual", kind: "manual", forwardRatios: [3.5, 1.95, 1.32, 1.03, .82], reverseRatio: -3.2, finalDriveRatio: 4.1 },
    { id: "manual-6-sport", name: "6-speed manual", kind: "manual", forwardRatios: [3.8, 2.2, 1.52, 1.19, 1, .8], reverseRatio: -3.5, finalDriveRatio: 3.7 },
    { id: "manual-6-pickup", name: "6-speed manual", kind: "manual", forwardRatios: [4.3, 2.33, 1.44, 1, .83, .67], reverseRatio: -4, finalDriveRatio: 3.9 },
  ],
  vehicles: [
    { ...prototypeVehicle, name: "Prototype RWD", category: "coupe", platformId: "sport", bodyStyle: "coupe", widthM: 1.8, heightM: 1.35, frontOverhangM: .95, frontMassFraction: .52, centerOfGravityHeightM: .48, dragCoefficient: .32, frontalAreaM2: 2.05, frontTireRadiusM: .32, rearTireRadiusM: .33, frontDriveFraction: 0, stockEngineId: "petrol-i6-turbo", stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe" },
    { id: "prototype-fwd", name: "Prototype FWD", category: "hatchback", platformId: "compact", bodyStyle: "hatchback", drivetrain: "FWD", lengthM: 3.95, wheelbaseM: 2.45, massKg: 1050, widthM: 1.7, heightM: 1.45, frontOverhangM: .78, frontMassFraction: .62, centerOfGravityHeightM: .52, dragCoefficient: .34, frontalAreaM2: 2.1, frontTireRadiusM: .29, rearTireRadiusM: .29, frontDriveFraction: 1, stockEngineId: "petrol-i4-na", stockTransmissionId: "manual-5-compact", visualAssetId: "placeholder-hatchback" },
    { id: "prototype-awd-diesel", name: "Prototype AWD Diesel", category: "diesel-truck", platformId: "utility", bodyStyle: "pickup", drivetrain: "AWD", lengthM: 5.2, wheelbaseM: 3.1, massKg: 1850, widthM: 1.85, heightM: 1.8, frontOverhangM: .95, frontMassFraction: .56, centerOfGravityHeightM: .75, dragCoefficient: .43, frontalAreaM2: 2.8, frontTireRadiusM: .36, rearTireRadiusM: .36, frontDriveFraction: .4, stockEngineId: "diesel-i4-turbo", stockTransmissionId: "manual-6-pickup", visualAssetId: "placeholder-pickup" },
    {
      id: "vector-saloon", name: "Vector Four", category: "sedan", platformId: "compact", bodyStyle: "hatchback", drivetrain: "FWD",
      lengthM: 4.52, wheelbaseM: 2.67, massKg: 1320, widthM: 1.78, heightM: 1.45, frontOverhangM: 0.88,
      frontMassFraction: 0.61, centerOfGravityHeightM: 0.5, dragCoefficient: 0.3, frontalAreaM2: 2.14,
      frontTireRadiusM: 0.31, rearTireRadiusM: 0.31, frontDriveFraction: 1, stockEngineId: "petrol-i4-na",
      stockTransmissionId: "manual-5-compact", visualAssetId: "placeholder-hatchback",
    },
    {
      id: "arc-sport", name: "Arc RS", category: "sports", platformId: "sport", bodyStyle: "coupe", drivetrain: "RWD",
      lengthM: 4.18, wheelbaseM: 2.48, massKg: 1130, widthM: 1.8, heightM: 1.23, frontOverhangM: 0.84,
      frontMassFraction: 0.49, centerOfGravityHeightM: 0.43, dragCoefficient: 0.29, frontalAreaM2: 1.85,
      frontTireRadiusM: 0.31, rearTireRadiusM: 0.32, frontDriveFraction: 0, stockEngineId: "petrol-i6-turbo",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
    {
      id: "iron-eight", name: "Iron Eight", category: "muscle", platformId: "sport", bodyStyle: "coupe", drivetrain: "RWD",
      lengthM: 4.85, wheelbaseM: 2.85, massKg: 1640, widthM: 1.92, heightM: 1.36, frontOverhangM: 0.99,
      frontMassFraction: 0.55, centerOfGravityHeightM: 0.53, dragCoefficient: 0.36, frontalAreaM2: 2.24,
      frontTireRadiusM: 0.33, rearTireRadiusM: 0.35, frontDriveFraction: 0, stockEngineId: "petrol-v8-na",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
    {
      id: "flare-gt", name: "Flare GT", category: "supercar", platformId: "track", bodyStyle: "coupe", drivetrain: "RWD",
      lengthM: 4.49, wheelbaseM: 2.68, massKg: 1420, widthM: 1.98, heightM: 1.15, frontOverhangM: 0.92,
      frontMassFraction: 0.44, centerOfGravityHeightM: 0.39, dragCoefficient: 0.32, frontalAreaM2: 1.91,
      frontTireRadiusM: 0.33, rearTireRadiusM: 0.34, frontDriveFraction: 0, stockEngineId: "petrol-v8-turbo",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
    {
      id: "apex-r", name: "Apex R", category: "hypercar", platformId: "track", bodyStyle: "coupe", drivetrain: "AWD",
      lengthM: 4.68, wheelbaseM: 2.77, massKg: 1570, widthM: 2.02, heightM: 1.17, frontOverhangM: 0.96,
      frontMassFraction: 0.46, centerOfGravityHeightM: 0.4, dragCoefficient: 0.34, frontalAreaM2: 1.98,
      frontTireRadiusM: 0.34, rearTireRadiusM: 0.35, frontDriveFraction: 0.35, stockEngineId: "petrol-v8-turbo",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
    {
      id: "mesa-pickup", name: "Mesa Pickup", category: "pickup", platformId: "utility", bodyStyle: "pickup", drivetrain: "RWD",
      lengthM: 5.1, wheelbaseM: 3.08, massKg: 1770, widthM: 1.9, heightM: 1.8, frontOverhangM: 0.94,
      frontMassFraction: 0.56, centerOfGravityHeightM: 0.75, dragCoefficient: 0.45, frontalAreaM2: 2.8,
      frontTireRadiusM: 0.36, rearTireRadiusM: 0.36, frontDriveFraction: 0, stockEngineId: "diesel-i4-turbo",
      stockTransmissionId: "manual-6-pickup", visualAssetId: "placeholder-pickup",
    },
    {
      id: "foundry-68", name: "Foundry 68", category: "classic", platformId: "sport", bodyStyle: "coupe", drivetrain: "RWD",
      lengthM: 4.7, wheelbaseM: 2.78, massKg: 1400, widthM: 1.86, heightM: 1.39, frontOverhangM: 0.92,
      frontMassFraction: 0.54, centerOfGravityHeightM: 0.56, dragCoefficient: 0.41, frontalAreaM2: 2.15,
      frontTireRadiusM: 0.32, rearTireRadiusM: 0.33, frontDriveFraction: 0, stockEngineId: "petrol-v8-na",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
    {
      id: "rail-special", name: "Rail Special", category: "drag", platformId: "track", bodyStyle: "coupe", drivetrain: "RWD",
      lengthM: 5.48, wheelbaseM: 3.7, massKg: 980, widthM: 1.85, heightM: 1.06, frontOverhangM: 0.78,
      frontMassFraction: 0.42, centerOfGravityHeightM: 0.37, dragCoefficient: 0.38, frontalAreaM2: 1.55,
      frontTireRadiusM: 0.28, rearTireRadiusM: 0.4, frontDriveFraction: 0, stockEngineId: "petrol-v8-turbo",
      stockTransmissionId: "manual-6-sport", visualAssetId: "placeholder-coupe",
    },
  ],
};
