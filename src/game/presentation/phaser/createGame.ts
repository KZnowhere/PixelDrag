import { backingSize } from "../art/visualLayout";
import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { StripScene } from "./StripScene";

export function createGame(parent: HTMLElement, runtime: GameRuntime, cinematicEnabled?: () => boolean): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    ...backingSize(parent.clientWidth, parent.clientHeight, devicePixelRatio),
    backgroundColor: "#242830",
    // The scene samples the fixed-step clock. A second cap here discards the
    // fractional remainder of each frame and skips draws even at 60 Hz.
    pixelArt: false,
    roundPixels: true,
    scale: { mode: Phaser.Scale.NONE },
    scene: [new StripScene(runtime, cinematicEnabled)],
    audio: { noAudio: true },
  });
}
