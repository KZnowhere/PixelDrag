"use client";

import { useEffect } from "react";
import { GameHost } from "../GameHost";
import { useGameRuntime } from "../GameProvider";
import { RuntimeDebugPanel } from "../RuntimeDebugPanel";
import { DrivingControls } from "../input/DrivingControls";

export function PlayPreview() {
  const runtime = useGameRuntime();
  useEffect(() => () => { runtime.pause(); }, [runtime]);
  return <>
    <GameHost />
    <RuntimeDebugPanel />
    <DrivingControls />
    <p className="muted">Development preview only. Input diagnostics are available; racing physics is not implemented.</p>
  </>;
}
