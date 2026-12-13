"use client";

import { useEffect } from "react";
import { GameHost } from "../GameHost";
import { useGameRuntime } from "../GameProvider";
import { RuntimeDebugPanel } from "../RuntimeDebugPanel";

export function PlayPreview() {
  const runtime = useGameRuntime();
  useEffect(() => () => { runtime.pause(); }, [runtime]);
  return <>
    <GameHost />
    <RuntimeDebugPanel />
    <p className="muted">Development preview only. Racing physics and driving controls are not implemented.</p>
  </>;
}
