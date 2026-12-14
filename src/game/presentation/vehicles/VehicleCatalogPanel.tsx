"use client";

import { useSyncExternalStore } from "react";
import { vehicleRegistry } from "../../domain/vehicles/catalog";

import { useGameRuntime } from "../GameProvider";

export function useOptionalSelectedVehicle() {
  const runtime = useGameRuntime();
  const get = () => runtime.getSnapshot().selectedVehicleId;
  const id = useSyncExternalStore(runtime.subscribe, get, get);
  return id === null ? null : vehicleRegistry.getVehicle(id);
}

export function useSelectedVehicle() {
  const vehicle = useOptionalSelectedVehicle();
  if (!vehicle) throw new Error("Vehicle-dependent screen mounted without a selected vehicle");
  return vehicle;
}
