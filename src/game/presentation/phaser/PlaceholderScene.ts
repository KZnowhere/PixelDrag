import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { prototypeVehicle, validateVehicle } from "../../domain/vehicle";
import { toVisualState, type VehicleRenderer, type VehicleVisualState } from "../contracts";
import { projectVehicle } from "../placeholderGeometry";

class PlaceholderVehicleRenderer implements VehicleRenderer {
  constructor(private readonly graphics: Phaser.GameObjects.Graphics, private readonly detailed: boolean) {}

  render(state: VehicleVisualState): void {
    const g = this.graphics;
    const { x, length, rearAxleX, frontAxleX } = projectVehicle(state, 100, 36);
    g.clear();
    g.fillStyle(0x75869a).fillRect(x, 282, length, 31);
    g.fillStyle(0x75869a).fillRect(x + length * .24, 263, length * .48, 19);
    if (this.detailed) g.fillStyle(0xb5c4d1).fillRect(x + length * .29, 266, length * .36, 13);
    for (const axleX of [rearAxleX, frontAxleX]) {
      g.fillStyle(0x151719).fillCircle(axleX, 311, 15);
      if (this.detailed) g.fillStyle(0x9099a2).fillCircle(axleX, 311, 7);
    }
  }
}

export class PlaceholderScene extends Phaser.Scene {
  private vehicleRenderer?: VehicleRenderer;
  private diagnostics?: Phaser.GameObjects.Text;
  private lastTick = -1;
  private lastStatus = "";

  constructor(private readonly runtime: GameRuntime) { super("architecture-preview"); }

  create(): void {
    const track = this.add.graphics();
    track.fillStyle(0x353a42).fillRect(0, 326, 960, 214);
    track.lineStyle(2, 0x9ca3af).lineBetween(0, 326, 960, 326);
    this.add.text(24, 24, "PIXELDRAG / F02", { fontSize: "20px", color: "#e5e7eb" });
    this.add.text(24, 54, "Side-view renderer smoke scene", { fontSize: "14px", color: "#a1a1aa" });
    validateVehicle(prototypeVehicle);
    this.vehicleRenderer = new PlaceholderVehicleRenderer(this.add.graphics(), this.runtime.getSnapshot().settings.graphics === "standard");
    this.diagnostics = this.add.text(24, 80, "", { fontSize: "14px", color: "#e5e7eb" });
    this.lastTick = -1;
    this.lastStatus = "";
    this.update();
  }

  update(): void {
    const state = this.runtime.getSnapshot();
    if (this.lastTick === state.tick && this.lastStatus === state.status) return;
    this.lastTick = state.tick;
    this.lastStatus = state.status;
    this.vehicleRenderer?.render(toVisualState(prototypeVehicle, state.vehicle));
    this.diagnostics?.setText(state.status + " | tick " + state.tick);
  }
}
