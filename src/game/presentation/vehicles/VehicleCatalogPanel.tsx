"use client";

import { useSyncExternalStore, useState } from "react";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { vehiclePlatforms } from "../../domain/vehicles/platform";
import { useGameRuntime } from "../GameProvider";

const vehicles = vehicleRegistry.listVehicles();
export function useSelectedVehicle() {
  const runtime = useGameRuntime();
  const get = () => runtime.getSnapshot().selectedVehicleId;
  return vehicleRegistry.getVehicle(useSyncExternalStore(runtime.subscribe, get, get));
}
export function VehicleCatalogPanel() {
  const runtime = useGameRuntime();
  const selected = useSelectedVehicle();
  const platform = vehiclePlatforms[selected.platformId];
  const [error, setError] = useState("");
  const { engine, transmission } = vehicleRegistry.resolveConfiguration(vehicleRegistry.stockConfiguration(selected.id));
  return (
    <section className="screen-panel" aria-label="Prototype vehicle catalog">
      <h2>Vehicle catalog</h2>
      <p>Fictional stock vehicle fixtures, not manufacturer specifications. Select a test vehicle for Play.</p>
      <label htmlFor="preview-vehicle">Preview vehicle</label>
      <select id="preview-vehicle" value={selected.id} onChange={event => {
        try { runtime.selectVehicle(event.target.value); setError(""); }
        catch (reason) { setError(reason instanceof Error ? reason.message : "Selection failed"); }
      }}>
        {vehicles.map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}
      </select>
      {error && <p role="alert">{error}</p>}
      <h3>{selected.name}</h3>
      <dl className="vehicle-data">
        <dt>Category</dt><dd>{selected.category}</dd>
        <dt>Suspension</dt><dd>{platform.suspension}</dd>
        <dt>Supported layouts</dt><dd>{platform.layouts.join(" / ")}</dd>
        <dt>Drivetrain</dt><dd>{selected.drivetrain}</dd>
        <dt>Mass</dt><dd>{selected.massKg} kg</dd>
        <dt>Length</dt><dd>{selected.lengthM} m</dd>
        <dt>Wheelbase</dt><dd>{selected.wheelbaseM} m</dd>
        <dt>Engine</dt><dd>{engine.name}</dd>
        <dt>Redline</dt><dd>{engine.redlineRpm} RPM</dd>
        <dt>Transmission</dt><dd>{transmission.name}</dd>
        <dt>Final drive</dt><dd>{transmission.finalDriveRatio}</dd>
      </dl>
      <p className="muted">Selection resets the diagnostic clock, not player progress. Session preview only; no ownership, purchases, swaps or engine simulation yet.</p>
    </section>
  );
}
