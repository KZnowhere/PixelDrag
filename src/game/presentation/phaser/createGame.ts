import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { StripScene } from "./StripScene";

export function createGame(parent: HTMLElement, runtime: GameRuntime, cinematicEnabled?: () => boolean): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: parent.clientWidth,
    height: parent.clientHeight,
    backgroundColor: "#242830",
    // The scene samples the fixed-step clock. A second cap here discards the
    // fractional remainder of each frame and skips draws even at 60 Hz.
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new StripScene(runtime, cinematicEnabled)],
    audio: { noAudio: true },
  });
}
