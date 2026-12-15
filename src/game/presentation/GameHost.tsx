"use client";
import { backingSize } from "./art/visualLayout";

import { useEffect, useRef, useState } from "react";
import { useGameRuntime } from "./GameProvider";

export function GameHost({ cinematicEnabled = true }: { cinematicEnabled?: boolean }) {
  const runtime = useGameRuntime();
  const host = useRef<HTMLDivElement>(null);
  const cinematic = useRef(cinematicEnabled);
  useEffect(() => { cinematic.current = cinematicEnabled; }, [cinematicEnabled]);
  const [attempt, retry] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    let disposed = false;
    let destroy: (() => void) | undefined;
    // Phaser references browser APIs; never import it on the server.
    void import("./phaser/createGame")
      .then(({ createGame }) => {
        if (disposed) return;
        const game = createGame(parent, runtime, () => cinematic.current);
        const resize = () => {
          if (game.isBooted && parent.clientWidth && parent.clientHeight) {
            const size=backingSize(parent.clientWidth,parent.clientHeight,devicePixelRatio);
            game.scale.resize(size.width,size.height);
          }
        };
        const observer = new ResizeObserver(resize);
        observer.observe(parent);
        window.addEventListener("resize",resize);
        destroy = () => {
          observer.disconnect();
          window.removeEventListener("resize",resize);
          game.destroy(true);
        };
      })
      .catch((reason: unknown) => {
        if (!disposed) setError(reason instanceof Error ? reason.message : "Game initialization failed");
      });
    return () => {
      disposed = true;
      destroy?.();
    };
  }, [runtime, attempt]);

  return (
    <>
      <div className="game-host" ref={host} aria-label="PixelDrag 2D preview" />
      {error && (
        <p role="alert">
          Unable to start track · {error}{" "}
          <button
            onClick={() => {
              setError(null);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      )}
    </>
  );
}
