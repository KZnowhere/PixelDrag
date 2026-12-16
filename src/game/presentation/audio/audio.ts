import type { GameRuntime, GameState } from "../../application/runtime";
import { treeLights } from "../../domain/burnout/tree";
import { audioRegistry } from "./audioAssets";
import { createAudioBufferCache } from "./audioBufferCache";
import { createAudioMixer, type EffectLayer } from "./audioMixer";
import { createSamplePlayer } from "./samplePlayer";
import { createEngineAudio, engineLoad } from "./engineAudio";
import { createTurboAudio } from "./turboAudio";
import { createDrivetrainAudio, exhaustProfile } from "./drivetrainAudio";
import { active } from "../../domain/workshop";
import type { OwnedVehicle } from "../../domain/progression";
import kd from "../../../../public/assets/vehicles/diesel-truck/kairo-d300-ec-2026/kd30-t.json";
import { smokeAt } from "../art/motion";
import { runoffSound } from "../art/cinematic";

export function motorTone(rpm: number, cylinders: number, throttle: number) {
  return { frequency: Math.max(20, (rpm * cylinders) / 120), gain: 0.028 + 0.048 * throttle };
}
// Pulse train at the four-stroke firing rate with a short metallic knock on each firing.
export function dieselPulse(rpm: number, torqueNm: number, throttle: number) {
  const load = Math.max(0, Math.min(1, torqueNm / kd.ratedTorqueNm));
  return {
    hz: rpm * kd.cylinders / 120,
    knock: kd.knock.idle + load * kd.knock.load,
    exhaust: kd.exhaust.idle + throttle * kd.exhaust.throttle + load * kd.exhaust.load,
  };
}

/** Original synthesized voices. Oscillators and gains live only for the active provider. */
export function soundBank(ctx: AudioContext, runtime: GameRuntime) {
  const mixer = createAudioMixer(ctx);
  const cache = createAudioBufferCache(ctx, audioRegistry);
  const samples = createSamplePlayer(ctx, audioRegistry, cache, mixer);
  const engineAudio = createEngineAudio(samples);
  const turboAudio = createTurboAudio(ctx, mixer.layers.turbo);
  const drivetrainAudio = createDrivetrainAudio(ctx, mixer.layers.exhaust, mixer.layers.transmission);
  let lastCar: OwnedVehicle | undefined, profile = exhaustProfile();
  const bus = mixer.layers.ui, music = mixer.music;
  const sustained = new Set<{ source: OscillatorNode; gain: GainNode }>();
  const transients = new Set<() => void>();
  let disposed = false;
  const tone = (
    hz: number,
    duration = 0.075,
    delay = 0,
    type: OscillatorType = "square",
    output = bus,
    volume = 0.04,
  ) => {
    if (disposed || ctx.state === "closed") return;
    const source = ctx.createOscillator(),
      envelope = ctx.createGain(),
      t = ctx.currentTime + delay;
    source.type = type;
    source.frequency.value = hz;
    source.connect(envelope);
    envelope.connect(output);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(volume, t + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const cleanup = () => {
      if (!transients.delete(cleanup)) return;
      source.onended = null;
      try { source.stop(); } catch { /* Already ended. */ }
      source.disconnect(); envelope.disconnect();
    };
    transients.add(cleanup);
    source.onended = cleanup;
    source.start(t);
    source.stop(t + duration + 0.01);
  };
  const chord = (notes: number[], volume = 0.045) =>
    notes.forEach((n, i) => tone(n, 0.25, 0.1 * i, "triangle", bus, volume));
  const voice = (type: OscillatorType, layer: EffectLayer) => {
    const oscillator = ctx.createOscillator(),
      gain = ctx.createGain();
    oscillator.type = type;
    gain.gain.value = 0;
    oscillator.connect(gain);
    gain.connect(mixer.layers[layer]);
    sustained.add({ source: oscillator, gain });
    oscillator.start();
    return (hz: number, level: number) => {
      oscillator.frequency.setTargetAtTime(hz, ctx.currentTime, 0.025);
      gain.gain.setTargetAtTime(level, ctx.currentTime, 0.02);
    };
  };
  const base = voice("triangle", "engine"),
    firing = voice("sawtooth", "engine"),
    rubber = voice("triangle", "tires"), knock = voice("square", "engine"),
    road = voice("triangle", "road"), brake = voice("sine", "brake");
  const update = (s: GameState, prev?: GameState) => {
    if (disposed || ctx.state === "closed") return;
    mixer.setSettings(s.settings);
    const running = s.status === "running" && !document.hidden;
    const setup = runtime.getSetupOrNull();
    if (!running && prev?.status === "running") { engineAudio.reset(); turboAudio.reset(); drivetrainAudio.reset(); samples.stopAll(); }
    if (!setup) {
      engineAudio.reset(); turboAudio.reset(); drivetrainAudio.reset(); samples.stopAll();
      base(60, 0); firing(60, 0); rubber(640, 0); knock(125, 0); road(60, 0); brake(180, 0);
      return;
    }
    const motor = s.powertrain.engine,
      engine = setup.powertrain.engine;
    const { frequency, gain } = motorTone(motor.rpm, engine.cylinders, motor.throttle);
    const limit = motor.rpm >= setup.ecu.revLimitRpm - 90;
    const finish = s.race.phase === "finished" ? s.race.finish : null;
    const mix = runoffSound(finish ? s.tick - finish.snapshotTick : null, s.vehicle.speedMps,
      finish?.finishSpeedMps ?? 0, runtime.getPedals().brake, s.postRace.phase === "complete");
    const amplitude = running ? gain * mix.engine * (limit && s.tick % 6 < 3 ? 0.1 : 1) : 0;
    const speed = Math.abs(s.vehicle.speedMps);
    road(45 + Math.min(100, speed), running ? mix.road : 0);
    brake(160 + Math.min(300, speed * 3), running ? mix.brake : 0);
    const rail = engine.id === kd.id;
    const coverage = engineAudio.update(motor.rpm, engineLoad(motor.torqueNm, motor.throttle, kd.ratedTorqueNm),
      amplitude, running && rail && ctx.state === "running");
    const synthesized = amplitude * Math.sqrt(1 - coverage);
    base(frequency / 2, synthesized * 1.25);
    firing(frequency, synthesized * (engine.fuel === "diesel" ? 0.85 : 0.55));
    const pulse = dieselPulse(motor.rpm, motor.torqueNm, motor.throttle);
    knock(pulse.hz * kd.knock.order, rail ? synthesized * pulse.knock : 0);
    const car = active(s.player?.progression, s.selectedVehicleId);
    if (car !== lastCar) { lastCar = car; profile = exhaustProfile(car?.installed); }
    const wheelOmega = s.vehicle.front.omega * setup.powertrain.drive.frontFraction + s.vehicle.rear.omega * (1 - setup.powertrain.drive.frontFraction);
    drivetrainAudio.update(engine, setup.powertrain.transmission, s.powertrain,
      { wheelOmega, clutch: runtime.getPedals().clutch, level: running ? mix.engine : 0 },
      profile, amplitude, coverage, running, (car?.id ?? s.selectedVehicleId ?? "") + ":" + engine.id);
    turboAudio.update(engine, motor, running ? mix.engine : 0, running);
    rubber(
      640 + Math.sin(s.tick * 0.2) * 80,
      smokeAt(s.vehicle.rear) || smokeAt(s.vehicle.front) ? amplitude * 0.48 : 0,
    );
    if (!prev) return;
    if (running && prev.status !== "running") {
      if (rail) {
        kd.starterHz.forEach((hz, i) => tone(hz, .09, i * .085, "sawtooth", bus, .038));
      } else chord([60, 100]);
    }
    if (s.tree !== prev.tree) {
      const lights = treeLights(s.tree),
        was = treeLights(prev.tree);
      if (lights.green && !was.green) tone(980, 0.32);
      else if (lights.red && !was.red) tone(95, 0.34);
      else if (lights.amber.some((a, i) => a && !was.amber[i])) tone(495, 0.15);
    }
    // Prefer the match outcome cue if both finish and outcome land on one tick.
    if (s.aiMatch?.phase === "complete" && prev.aiMatch?.phase !== "complete")
      chord(s.aiMatch.outcome === "player" ? [523, 659, 784, 1047] : [392, 349, 261]);
    else if (s.race.phase === "finished" && prev.race.phase !== "finished") chord([440, 660, 880]);
    if (s.player?.id === prev.player?.id && s.player?.credits !== prev.player?.credits) chord([840, 1150]);
    else if (s.player?.progression?.vehicles !== prev.player?.progression?.vehicles && s.status === "paused")
      chord([220, 440]);
  };
  update(runtime.getSnapshot());
  const off = runtime.on("stateChanged", ({ previous, current }) => update(current, previous));
  return {
    samples,
    suspend: () => { engineAudio.reset(); turboAudio.reset(); drivetrainAudio.reset(); samples.stopAll(); },
    off: () => {
      if (disposed) return;
      disposed = true; off(); engineAudio.reset(); turboAudio.dispose(); drivetrainAudio.dispose(); samples.dispose();
      for (const cleanup of [...transients]) cleanup();
      for (const { source, gain } of sustained) {
        try { source.stop(); } catch { /* Already stopped. */ }
        source.disconnect(); gain.disconnect();
      }
      sustained.clear(); mixer.dispose();
    },
    select: () => tone(500, 0.07, 0, "triangle"),
    confirm: () => tone(740, 0.1),
    menu: () =>
      [110, 165, 220, 247, 330, 294, 220, 165].forEach((hz, i) =>
        tone(hz, 0.46, 0.18 * i, "triangle", music, 0.057),
      ),
  };
}
