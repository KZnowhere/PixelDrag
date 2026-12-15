import * as Phaser from "phaser";
import type { GameRuntime, GameState } from "../../application/runtime";
import { cache } from "../art/assets";
import { camera, drawCourse, scenery } from "../art/course";
import { CarAnimation } from "../art/motion";
import { appearance } from "../../domain/store";
import { active } from "../../domain/workshop";
import { STAGE_END_M } from "../../domain/burnout/staging";
import { STEP_MS } from "../../application/clock";
import { graphicsPlan, opponentTrim, rasterSize, resolveLook, showcaseKey } from "../art/visualLayout";
import { manifests } from "../art/manifest";

const environments = cache<ReturnType<typeof scenery>>(2);
export class StripScene extends Phaser.Scene {
  private last?: GameState;
  private lastCinematic?: boolean;
  private paintedWidth = 0;
  private paintedHeight = 0;
  private readonly motion = matchMedia("(prefers-reduced-motion: reduce)");
  private track?: ReturnType<typeof scenery>;
  private player = new CarAnimation();
  private rival = new CarAnimation();
  private image!: Phaser.GameObjects.Image;
  private target!: Phaser.Textures.CanvasTexture;
  constructor(private runtime: GameRuntime, private cinematicEnabled: () => boolean = () => true) {
    super("strip");
  }
  create() {
    this.target = this.textures.createCanvas("strip-frame", 640, 240)!;
    this.image = this.add.image(0, 0, this.target).setOrigin(0);
    const off = this.runtime.on("stateChanged", ({ action, previous, current }) => {
      if (action !== "tick" && current.tick !== 0) return;
      // A terminal lane can be frozen while the other lane continues. Never
      // animate its wheels from stale omega, or accumulate on a reset.
      if (!current.tick || current.vehicle !== previous.vehicle)
        this.player.step(current.vehicle, current.tick ? STEP_MS / 1000 : 0, current.powertrain.engine.rpm);
      if (current.aiMatch && (!current.tick ||
          current.aiMatch.launch.participant.vehicle !== previous.aiMatch?.launch.participant.vehicle))
        this.rival.step(current.aiMatch.launch.participant.vehicle, current.tick ? STEP_MS / 1000 : 0,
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
    const cinematic = this.cinematicEnabled() && !this.motion.matches;
    // Phaser reconstructs displayHeight as frameHeight * scaleY. A fractional
    // roundoff there must not turn every frame into a resize (e.g. 306 -> 470).
    if (this.last && this.lastCinematic === cinematic && this.paintedWidth === width && this.paintedHeight === height) {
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
        s.race.phase === this.last.race.phase &&
        s.postRace.phase === this.last.postRace.phase &&
        s.aiMatch?.postRace.phase === this.last.aiMatch?.postRace.phase
      )
        return;
    }
    const {strip,effects:details}=graphicsPlan(s.settings,this.motion.matches);
    if (!this.track || s.trackId !== this.last?.trackId || s.settings.graphics !== this.last?.settings.graphics)
      this.track = environments(s.trackId+strip, () => scenery(s.trackId,strip));
    this.last = s;
    this.lastCinematic = cinematic;
    const {width:w,height:h} = rasterSize(width,height,s.settings.resolution / 100 * (strip === 1 ? .65 : 1));
    const ctx = this.target.context;
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      this.target.setSize(w, h);
      this.image.setTexture("strip-frame");
    }
    this.image.setDisplaySize(width, height);
    this.paintedWidth = width;
    this.paintedHeight = height;
    ctx.imageSmoothingEnabled = s.settings.graphics === "standard";
    const c = camera(s, w, h, cinematic);
    drawCourse(ctx, s, this.track, c);
    const m = s.aiMatch;
    if (m && manifests[m.definition.configuration.vehicleId]) {
      const { vehicle, powertrain } = m.launch.participant;
      const origin = "start" in m.race ? m.race.start.startBeamM : m.launch.staging.originM + STAGE_END_M;
      this.rival.draw(
        ctx,
        m.definition.configuration.vehicleId,
        appearance({ id:"ai-visual", configuration:m.definition.configuration,
          installed:m.build?.installed, tune:m.build?.tune, style:opponentTrim(m.selection.seed) }),
        vehicle,
        powertrain,
        c.start + (vehicle.distanceM - origin) * c.scale,
        h * 0.68,
        c.scale,
        s.tick,
        details,
        s.settings.particles,
        (m.launch.participant.lastInput?.brake ?? 0) > 0,
        m.definition.fuel === "diesel",
        s.trackId, strip,
      );
    }
    const playerManifest = s.selectedVehicleId === null ? undefined : manifests[s.selectedVehicleId];
    if (s.selectedVehicleId !== null && playerManifest) {
      const look = resolveLook(playerManifest,appearance(active(s.player?.progression,s.selectedVehicleId)));
      this.game.canvas.dataset.playerVisualKey = showcaseKey(playerManifest,look,false);
      this.player.draw(
      ctx,
      s.selectedVehicleId,
      look,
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
        s.trackId, strip,
      );
    } else delete this.game.canvas.dataset.playerVisualKey;
    this.image.setPosition(
      0,
      details && s.postRace.phase === "idle" && s.settings.shake && s.powertrain.gearbox.shiftRemainingS > 0
        ? Math.round(Math.sin(s.tick * 3) * 2)
        : 0,
    );
    this.target.refresh();
    this.game.canvas.dataset.tick = String(s.tick);
    this.game.canvas.dataset.cameraMode = c.blend > 0 ? "cinematic" : "race";
  }
}
