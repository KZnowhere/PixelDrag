import * as Phaser from "phaser";
import type { GameRuntime } from "../../application/runtime";
import { vehicleRegistry } from "../../domain/vehicles/catalog";
import { toVisualState, type VehicleRenderer, type VehicleVisualState } from "../contracts";
import { projectVehicle } from "../placeholderGeometry";

class PlaceholderVehicleRenderer implements VehicleRenderer {
  constructor(private readonly graphics: Phaser.GameObjects.Graphics, private readonly detailed: boolean, private readonly ground=326, private readonly camera?:()=>number) {}
  render(state: VehicleVisualState): void {
    const g = this.graphics;
    const { x, length, height, rearAxleX, frontAxleX, rearRadius, frontRadius } = projectVehicle(state, 100 - Math.max(0, (this.camera?.()??state.distanceM) * 36 - 220), 36);
    const ground = this.ground, roofY = ground - height, bodyY = roofY + height * .37, lowerY = ground - Math.min(frontRadius, rearRadius) * .55;
    const cabX = state.bodyStyle === "pickup" ? .43 : .2;
    const cabWidth = state.bodyStyle === "pickup" ? .26 : state.bodyStyle === "hatchback" ? .58 : .48;
    const color = state.bodyStyle === "pickup" ? 0x9b8265 : state.bodyStyle === "hatchback" ? 0x708e76 : 0x75869a;
    g.clear();
    const offset = ((state.distanceM * 36) % 100 + 100) % 100;
    for (let marker = -offset; marker < 960; marker += 100) g.fillStyle(0x777c83).fillRect(marker, ground + 20, 42, 3);
    g.fillStyle(color).fillRect(x, bodyY, length, lowerY - bodyY);
    g.fillStyle(color).fillRect(x + length * cabX, roofY, length * cabWidth, bodyY - roofY);
    if (this.detailed) g.fillStyle(0xb5c4d1).fillRect(x + length * (cabX + .035), roofY + 3, length * (cabWidth - .07), Math.max(2, bodyY - roofY - 6));
    for (const [axleX, radius] of [[rearAxleX, rearRadius], [frontAxleX, frontRadius]]) {
      g.fillStyle(0x151719).fillCircle(axleX, ground - radius, radius);
      if (this.detailed) g.fillStyle(0x9099a2).fillCircle(axleX, ground - radius, radius * .45);
    }
  }
}
export class PlaceholderScene extends Phaser.Scene {
  private vehicleRenderer?: VehicleRenderer;
  private opponentRenderer?: VehicleRenderer;
  private opponentGraphics?: Phaser.GameObjects.Graphics;
  private lastMatch: ReturnType<GameRuntime["getSnapshot"]>["aiMatch"] = null;
  private diagnostics?: Phaser.GameObjects.Text;
  private lastTick = -1;
  private lastStatus = "";
  private lastVehicleId = "";
  constructor(private readonly runtime: GameRuntime) { super("architecture-preview"); }
  create(): void {
    const track = this.add.graphics();
    track.fillStyle(0x353a42).fillRect(0, 326, 960, 214);
    track.lineStyle(2, 0x9ca3af).lineBetween(0, 326, 960, 326);
    this.add.text(24, 24, "PIXELDRAG / V01", { fontSize: "20px", color: "#e5e7eb" });
    this.add.text(24, 54, "Side-view renderer smoke scene", { fontSize: "14px", color: "#a1a1aa" });
    this.vehicleRenderer = new PlaceholderVehicleRenderer(this.add.graphics(), this.runtime.getSnapshot().settings.graphics === "standard");
    this.opponentGraphics=this.add.graphics();
    this.opponentRenderer=new PlaceholderVehicleRenderer(this.opponentGraphics,this.runtime.getSnapshot().settings.graphics==="standard",220,()=>{
      const s=this.runtime.getSnapshot();return s.vehicle.distanceM-s.staging.originM;
    });
    this.diagnostics = this.add.text(24, 80, "", { fontSize: "14px", color: "#e5e7eb" });
    this.lastTick = -1; this.lastStatus = ""; this.lastVehicleId = "";
    this.update();
  }
  update(): void {
    const state = this.runtime.getSnapshot();
    if (this.lastTick === state.tick && this.lastStatus === state.status && this.lastVehicleId === state.selectedVehicleId && this.lastMatch===state.aiMatch) return;
    this.lastTick = state.tick; this.lastStatus = state.status; this.lastVehicleId = state.selectedVehicleId;
    this.lastMatch=state.aiMatch;
    const vehicle = vehicleRegistry.getVehicle(state.selectedVehicleId);
    const visual=toVisualState(vehicle,state.vehicle);
    this.vehicleRenderer?.render(state.aiMatch?{...visual,distanceM:state.vehicle.distanceM-state.staging.originM}:visual);
    if(state.aiMatch){
      const m=state.aiMatch,opponent=vehicleRegistry.getVehicle(m.definition.configuration.vehicleId);
      const other=toVisualState(opponent,m.launch.participant.vehicle);
      this.opponentRenderer?.render({...other,distanceM:other.distanceM-m.launch.staging.originM});
    }else this.opponentGraphics?.clear();
    this.diagnostics?.setText(vehicle.name + " | " + state.status + " | tick " + state.tick);
  }
}
