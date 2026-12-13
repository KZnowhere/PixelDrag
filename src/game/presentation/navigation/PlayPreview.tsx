"use client";

import { useEffect } from "react";
import { GameHost } from "../GameHost";
import { useGameRuntime } from "../GameProvider";
import { RuntimeDebugPanel } from "../RuntimeDebugPanel";
import { DrivingControls } from "../input/DrivingControls";
import { useSelectedVehicle } from "../vehicles/VehicleCatalogPanel";

export function PlayPreview() {
  const runtime = useGameRuntime();
  const vehicle = useSelectedVehicle();
  useEffect(() => () => { runtime.pause(); }, [runtime]);
  return <>
    <p>Active preview: {vehicle.name}</p>
    <GameHost />
    <RuntimeDebugPanel />
    <DrivingControls />
    <p className="muted">Start the clock to run the engine. Hold the clutch and shift up to apply torque against the stationary axles.</p>
  </>;
}
