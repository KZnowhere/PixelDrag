import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { PlaceholderScene } from "./PlaceholderScene";

export function createGame(parent: HTMLElement, runtime: GameRuntime): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 540,
    backgroundColor: "#242830",
    fps: { limit: runtime.getSnapshot().settings.fpsLimit },
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new PlaceholderScene(runtime)],
    audio: { noAudio: true },
  });
}
