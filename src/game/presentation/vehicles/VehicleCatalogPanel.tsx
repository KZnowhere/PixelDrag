"use client";

import { useSyncExternalStore } from "react";
import { vehicleRegistry } from "../../domain/vehicles/catalog";

import { useGameRuntime } from "../GameProvider";

export function useSelectedVehicle() {
  const runtime = useGameRuntime();
  const get = () => runtime.getSnapshot().selectedVehicleId;
  return vehicleRegistry.getVehicle(useSyncExternalStore(runtime.subscribe, get, get));
}
