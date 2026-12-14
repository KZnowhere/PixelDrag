import type { GameRuntime, GameState } from "../../application/runtime";
import { treeLights } from "../../domain/burnout/tree";
import { effectiveVolume } from "../../application/settings";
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
  const bus = ctx.createGain(),
    music = ctx.createGain();
  bus.connect(ctx.destination);
  music.connect(ctx.destination);
  const tone = (
    hz: number,
    duration = 0.075,
    delay = 0,
    type: OscillatorType = "square",
    output = bus,
    volume = 0.04,
  ) => {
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
    source.start(t);
    source.stop(t + duration + 0.01);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
    };
  };
  const chord = (notes: number[], volume = 0.045) =>
    notes.forEach((n, i) => tone(n, 0.25, 0.1 * i, "triangle", bus, volume));
  const voice = (type: OscillatorType) => {
    const oscillator = ctx.createOscillator(),
      gain = ctx.createGain();
    oscillator.type = type;
    gain.gain.value = 0;
    oscillator.connect(gain);
    gain.connect(bus);
    oscillator.start();
    return (hz: number, level: number) => {
      oscillator.frequency.setTargetAtTime(hz, ctx.currentTime, 0.025);
      gain.gain.setTargetAtTime(level, ctx.currentTime, 0.02);
    };
  };
  const base = voice("triangle"),
    firing = voice("sawtooth"),
    turbo = voice("sine"),
    rubber = voice("triangle"), knock = voice("square"), exhaust = voice("triangle"),
    road = voice("triangle"), brake = voice("sine");
  const update = (s: GameState, prev?: GameState) => {
    if (ctx.state === "closed") return;
    bus.gain.setTargetAtTime(effectiveVolume(s.settings, "effects"), ctx.currentTime, 0.012);
    music.gain.setTargetAtTime(effectiveVolume(s.settings, "music"), ctx.currentTime, 0.012);
    const running = s.status === "running" && !document.hidden;
    const setup = runtime.getSetupOrNull();
    if (!setup) {
      base(60, 0); firing(60, 0); turbo(550, 0); rubber(640, 0); knock(125, 0); exhaust(50, 0); road(60, 0); brake(180, 0);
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
    base(frequency / 2, amplitude * 1.25);
    firing(frequency, amplitude * (engine.fuel === "diesel" ? 0.85 : 0.55));
    const rail = engine.id === kd.id;
    const pulse = dieselPulse(motor.rpm, motor.torqueNm, motor.throttle);
    knock(pulse.hz * kd.knock.order, rail ? amplitude * pulse.knock : 0);
    exhaust(pulse.hz * kd.exhaust.order, rail ? amplitude * pulse.exhaust : 0);
    const boost = motor.boostPa / Math.max(1, engine.maxBoostPa);
    turbo(550 + 1200 * boost, amplitude * boost * 0.17);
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
    if (s.powertrain.gearbox.gear !== prev.powertrain.gearbox.gear) tone(87, 0.12);
    if (prev.powertrain.engine.throttle > 0.28 && motor.throttle <= 0.28 && boost > 0.15)
      chord([1100, 880, 420], 0.025);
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
    off,
    select: () => tone(500, 0.07, 0, "triangle"),
    confirm: () => tone(740, 0.1),
    menu: () =>
      [110, 165, 220, 247, 330, 294, 220, 165].forEach((hz, i) =>
        tone(hz, 0.46, 0.18 * i, "triangle", music, 0.057),
      ),
  };
}
