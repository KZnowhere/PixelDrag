"use client";

import { useEffect } from "react";
import { GameHost } from "../GameHost";
import { useGameRuntime } from "../GameProvider";
import { RuntimeDebugPanel } from "../RuntimeDebugPanel";
import { BurnoutPanel } from "../burnout/BurnoutPanel";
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
    <BurnoutPanel />
    <DrivingControls />
    <p className="muted">Start the clock to run the engine. Hold the clutch, shift up into first, then release the clutch and apply throttle.</p>
  </>;
}
