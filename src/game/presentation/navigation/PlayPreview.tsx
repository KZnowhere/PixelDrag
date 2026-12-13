"use client";

import { useEffect, useState } from "react";
import { GameHost } from "../GameHost";
import { useGameRuntime } from "../GameProvider";
import { RuntimeDebugPanel } from "../RuntimeDebugPanel";
import { RaceHandoffPanel } from "../burnout/RaceHandoffPanel";
import type { TreeMode } from "../../domain/burnout/tree";
import type { LaunchPurpose } from "../../domain/burnout/raceHandoff";
import { ChristmasTree } from "../burnout/ChristmasTree";
import { StagingPanel } from "../burnout/StagingPanel";
import { BurnoutPanel } from "../burnout/BurnoutPanel";
import { RaceResults } from "../racing/RaceResults";
import { OpponentPanel } from "../racing/OpponentPanel";
import { RacingHUD } from "../racing/RacingHUD";
import { DrivingControls } from "../input/DrivingControls";
import { useSelectedVehicle } from "../vehicles/VehicleCatalogPanel";

export function PlayPreview() {
  const runtime = useGameRuntime();
  const vehicle = useSelectedVehicle();
  const [mode,setMode]=useState<TreeMode>("sportsman");
  const [purpose,setPurpose]=useState<LaunchPurpose>("practice");
  useEffect(() => () => { runtime.pause(); }, [runtime]);
  return <>
    <p>Active preview: {vehicle.name}</p>
    <GameHost />
    <div className="race-cockpit">
      <RacingHUD />
      <DrivingControls treeSelection={{mode,purpose}} />
    </div>
    <OpponentPanel />
    <RaceResults />
    <RuntimeDebugPanel />
    <BurnoutPanel />
    <StagingPanel />
    <ChristmasTree mode={mode} purpose={purpose} setMode={setMode} setPurpose={setPurpose} />
    <RaceHandoffPanel />
    <p className="muted">Start the clock to run the engine. Hold the clutch, shift up into first, then release the clutch and apply throttle.</p>
  </>;
}
