import * as Phaser from "phaser";
import type { GameRuntime, GameState } from "../../application/runtime";
import { cache } from "../art/assets";
import { camera, drawCourse, scenery } from "../art/course";
import { CarAnimation } from "../art/motion";
import { appearance } from "../../domain/store";
import { active } from "../../domain/workshop";
import { STAGE_END_M } from "../../domain/burnout/staging";

const environments = cache<ReturnType<typeof scenery>>(2);
export class StripScene extends Phaser.Scene {
  private last?: GameState;
  private readonly motion = matchMedia("(prefers-reduced-motion: reduce)");
  private track?: ReturnType<typeof scenery>;
  private player = new CarAnimation();
  private rival = new CarAnimation();
  private image!: Phaser.GameObjects.Image;
  private target!: Phaser.Textures.CanvasTexture;
  constructor(private runtime: GameRuntime) {
    super("strip");
  }
  create() {
    this.target = this.textures.createCanvas("strip-frame", 640, 240)!;
    this.image = this.add.image(0, 0, this.target).setOrigin(0);
    const off = this.runtime.on("stateChanged", ({ action, current }) => {
      if (action !== "tick" && current.tick !== 0) return;
      this.player.step(current.vehicle, current.tick ? 1 / 60 : 0, current.powertrain.engine.rpm);
      if (current.aiMatch)
        this.rival.step(current.aiMatch.launch.participant.vehicle, current.tick ? 1 / 60 : 0,
          current.aiMatch.launch.participant.powertrain.engine.rpm);
    });
    this.events.once("shutdown", off);
    this.update();
  }
  update() {
    const s = this.runtime.getSnapshot(),
      width = this.scale.width,
      height = this.scale.height;
    if (!width || !height) return;
    if (this.last && this.image.displayWidth === width && this.image.displayHeight === height) {
      if (this.last === s) return;
      // Paint every other physics tick at 30 fps. A resize, pause, or change
      // to the tree must always be visible on the next browser frame.
      if (
        s.settings.fpsLimit === 30 &&
        s.settings === this.last.settings &&
        s.status === "running" &&
        this.last.status === "running" &&
        s.tick === this.last.tick + 1 &&
        s.tree.phase === this.last.tree.phase &&
        s.race.phase === this.last.race.phase
      )
        return;
    }
    if (!this.track || s.trackId !== this.last?.trackId)
      this.track = environments(s.trackId, () => scenery(s.trackId));
    this.last = s;
    const ratio = width / height,
      density = s.settings.resolution / 100;
    const w = Math.round(density * Math.max(288, Math.min(1200, 240 * ratio))),
      h = Math.min(800, Math.round(w / ratio));
    const ctx = this.target.context;
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      this.target.setSize(w, h);
      this.image.setTexture("strip-frame");
    }
    this.image.setDisplaySize(width, height);
    ctx.imageSmoothingEnabled = false;
    drawCourse(ctx, s, this.track);
    const details = s.settings.graphics === "standard" && !s.settings.reducedMotion && !this.motion.matches,
      c = camera(s, w, h);
    const m = s.aiMatch;
    if (m) {
      const { vehicle, powertrain } = m.launch.participant;
      const origin = "start" in m.race ? m.race.start.startBeamM : m.launch.staging.originM + STAGE_END_M;
      this.rival.draw(
        ctx,
        m.definition.configuration.vehicleId,
        { paint: 3, stripe: 2, wheel: 1 },
        vehicle,
        powertrain,
        c.start + (vehicle.distanceM - origin) * c.scale,
        h * 0.68,
        c.scale,
        s.tick,
        details,
        s.settings.particles,
        vehicle.accelerationMps2 < -1,
        m.definition.fuel === "diesel",
      );
    }
    if (s.selectedVehicleId !== null) this.player.draw(
      ctx,
      s.selectedVehicleId,
      appearance(active(s.player?.progression, s.selectedVehicleId)),
      s.vehicle,
      s.powertrain,
      c.nose,
      h * (m ? 0.925 : 0.88),
      c.scale,
      s.tick,
      details,
      s.settings.particles,
      s.tick > 0 && this.runtime.getPedals().brake > 0,
      this.runtime.getSetup().powertrain.engine.fuel === "diesel",
    );
    this.image.setPosition(
      0,
      details && s.settings.shake && s.powertrain.gearbox.shiftRemainingS > 0
        ? Math.round(Math.sin(s.tick * 3) * 2)
        : 0,
    );
    this.target.refresh();
    this.game.canvas.dataset.tick = String(s.tick);
  }
}
