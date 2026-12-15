import type { EngineDefinition, TransmissionDefinition } from "../../domain/vehicles/definitions";

/** Reusable fictional mechanical component definitions. These are not vehicle models.
 * IDs and calibration values remain unchanged for fitment and save compatibility. */
export const sharedEngines: readonly EngineDefinition[] = [
    { id: "petrol-i4-na", name: "1.6 L I4 petrol", fuel: "petrol", layout: "inline", cylinders: 4, displacementM3: .0016, induction: "naturally-aspirated", idleRpm: 800, redlineRpm: 7000, limiterRpm: 7300,
      maxBoostPa: 0,
      packaging: {"massKg": 110, "lengthM": 0.64, "widthM": 0.6, "heightM": 0.61, "coolingKw": 70, "mount": "compact", "orientation": "transverse", "bellhousing": "compact"},
      torqueCurve: [[800, 78], [2500, 131], [4800, 156], [6200, 141], [7300, 102]], inertiaKgM2: 0.17, frictionNm: 11,
      throttleTimeS: 0.12, compressionRatio: 10.5, volumetricEfficiency: 0.93, reliability: 0.95 },
    { id: "petrol-i6-turbo", name: "3.0 L I6 turbo petrol", fuel: "petrol", layout: "inline", cylinders: 6, displacementM3: .003, induction: "turbocharged", idleRpm: 800, redlineRpm: 7200, limiterRpm: 7500,
      maxBoostPa: 90000,
      packaging: {"massKg": 195, "lengthM": 0.82, "widthM": 0.64, "heightM": 0.68, "coolingKw": 160, "mount": "sport", "orientation": "longitudinal", "bellhousing": "sport"},
      torqueCurve: [[800, 110], [2500, 231], [4500, 278], [6500, 249], [7500, 208]], inertiaKgM2: 0.24, frictionNm: 18,
      throttleTimeS: 0.14, compressionRatio: 9.5, volumetricEfficiency: 0.95, reliability: 0.92 },
    { id: "diesel-i4-turbo", name: "2.8 L I4 turbo diesel", fuel: "diesel", layout: "inline", cylinders: 4, displacementM3: .0028, induction: "turbocharged", idleRpm: 750, redlineRpm: 4200, limiterRpm: 4500,
      maxBoostPa: 135000,
      packaging: {"massKg": 250, "lengthM": 0.79, "widthM": 0.75, "heightM": 0.81, "coolingKw": 155, "mount": "heavy", "orientation": "longitudinal", "bellhousing": "heavy"},
      torqueCurve: [[750, 160], [1600, 248], [2600, 270], [3800, 199], [4500, 135]], inertiaKgM2: 0.42, frictionNm: 28,
      throttleTimeS: 0.19, compressionRatio: 16.4, volumetricEfficiency: 0.88, reliability: 0.96 },
    { id: "petrol-v8-na", name: "5.0 L V8 petrol", fuel: "petrol", layout: "v", cylinders: 8, displacementM3: .005, induction: "naturally-aspirated", idleRpm: 750, redlineRpm: 6400, limiterRpm: 6700,
      maxBoostPa: 0,
      packaging: {"massKg": 215, "lengthM": 0.78, "widthM": 0.85, "heightM": 0.7, "coolingKw": 170, "mount": "sport", "orientation": "longitudinal", "bellhousing": "sport"},
      torqueCurve: [[750, 180], [2400, 354], [4400, 468], [6000, 402], [6700, 314]], inertiaKgM2: 0.31, frictionNm: 23,
      throttleTimeS: 0.15, compressionRatio: 11.2, volumetricEfficiency: 0.96, reliability: 0.9 },
    { id: "petrol-v8-turbo", name: "4.0 L V8 turbo petrol", fuel: "petrol", layout: "v", cylinders: 8, displacementM3: .004, induction: "turbocharged", idleRpm: 850, redlineRpm: 7700, limiterRpm: 8000,
      maxBoostPa: 155000,
      packaging: {"massKg": 225, "lengthM": 0.8, "widthM": 0.88, "heightM": 0.72, "coolingKw": 320, "mount": "sport", "orientation": "longitudinal", "bellhousing": "sport"},
      torqueCurve: [[850, 144], [2800, 310], [4900, 386], [7200, 345], [8000, 292]], inertiaKgM2: 0.26, frictionNm: 19,
      throttleTimeS: 0.11, compressionRatio: 9.6, volumetricEfficiency: 0.98, reliability: 0.88 },
  ];

export const sharedTransmissions: readonly TransmissionDefinition[] = [
    { id: "manual-5-compact", fitment: {"bellhousing": "compact", "orientation": "transverse", "layouts": ["FWD", "AWD"]},
      name: "5-speed manual", shiftTimeS: .24, efficiency: .96, capacityNm: 220, stallMultiplier: 1, kind: "manual", forwardRatios: [3.5, 1.95, 1.32, 1.03, .82], reverseRatio: -3.2, finalDriveRatio: 4.1 },
    { id: "manual-6-sport", fitment: {"bellhousing": "sport", "orientation": "longitudinal", "layouts": ["RWD", "AWD"]},
      name: "6-speed manual", shiftTimeS: .24, efficiency: .96, capacityNm: 820, stallMultiplier: 1, kind: "manual", forwardRatios: [3.8, 2.2, 1.52, 1.19, 1, .8], reverseRatio: -3.5, finalDriveRatio: 3.7 },
    { id: "manual-6-pickup", fitment: {"bellhousing": "heavy", "orientation": "longitudinal", "layouts": ["RWD", "AWD"]},
      name: "6-speed manual", shiftTimeS: .24, efficiency: .96, capacityNm: 680, stallMultiplier: 1, kind: "manual", forwardRatios: [4.3, 2.33, 1.44, 1, .83, .67], reverseRatio: -4, finalDriveRatio: 3.9 },
    { id: "automatic-6", fitment: {"bellhousing": "compact", "orientation": "transverse", "layouts": ["FWD", "AWD"]},
      name: "6-speed automatic", kind: "automatic", forwardRatios: [4.1, 2.4, 1.58, 1.16, .88, .68], reverseRatio: -3.4, finalDriveRatio: 3.6, shiftTimeS: .19, efficiency: .92, capacityNm: 680, stallMultiplier: 1.9 },
    { id: "dct-7", fitment: {"bellhousing": "sport", "orientation": "longitudinal", "layouts": ["RWD", "AWD"]},
      name: "7-speed dual clutch", kind: "dual-clutch", forwardRatios: [3.8, 2.53, 1.88, 1.49, 1.18, .95, .79], reverseRatio: -3.2, finalDriveRatio: 3.5, shiftTimeS: .06, efficiency: .95, capacityNm: 1050, stallMultiplier: 1 },
    { id: "sequential-6", fitment: {"bellhousing": "sport", "orientation": "longitudinal", "layouts": ["RWD", "AWD"]},
      name: "6-speed sequential", kind: "sequential", forwardRatios: [3, 2.26, 1.8, 1.49, 1.25, 1], reverseRatio: -3, finalDriveRatio: 3.6, shiftTimeS: .08, efficiency: .97, capacityNm: 650, stallMultiplier: 1 },
    { id: "drag-auto-3", fitment: {"bellhousing": "sport", "orientation": "longitudinal", "layouts": ["RWD", "AWD"]},
      name: "3-speed drag automatic", kind: "drag-automatic", forwardRatios: [2.48, 1.48, 1], reverseRatio: -2.08, finalDriveRatio: 4.11, shiftTimeS: .1, efficiency: .92, capacityNm: 1550, stallMultiplier: 2.4 },
  ];
