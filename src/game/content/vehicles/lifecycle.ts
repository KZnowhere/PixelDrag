import type { VehicleLifecycleRecord } from "../../domain/vehicles/lifecycle";

/** Planning records are independent of vehicle packages. No prototype can be promoted here. */
export const vehicleLifecycleRecords: readonly VehicleLifecycleRecord[] = Object.freeze([
  {
    vehicleId: "kairo-d300-ec-2026",
    category: "diesel-truck",
    history: [
      { status: "PLANNED", date: "2026-12-14", reference: "Vehicle Catalog Refactor / planned individual content PR" },
    ],
  },
]);
