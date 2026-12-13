import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { StripScene } from "./StripScene";

export function createGame(parent: HTMLElement, runtime: GameRuntime): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: parent.clientWidth,
    height: parent.clientHeight,
    backgroundColor: "#242830",
    fps: { limit: runtime.getSnapshot().settings.fpsLimit },
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new StripScene(runtime)],
    audio: { noAudio: true },
  });
}
