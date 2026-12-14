/** Renderer-only, deterministic presentation sampled from the authoritative fixed clock. */
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const ease = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
export function cinematicFraming(ageTicks: number | null, speedMps: number, width: number, height: number,
    rival: boolean, enabled: boolean) {
  const baseScale = Math.min(width / 11.8, height * (rival ? .133 : .163));
  const blend = ageTicks === null || !enabled ? 0 : ease(ageTicks / 60);
  const speed = clamp01(Math.abs(speedMps) / 80);
  const portrait = width < height;
  // Reveal forward travel while keeping the car inside both portrait and landscape frames.
  const nose = width * (.54 + blend * ((portrait ? .04 : .10) + .04 * speed));
  const scale = baseScale * (1 - blend * (portrait ? .08 : .16));
  return { nose, scale, blend };
}
export function runoffSound(ageTicks: number | null, speedMps: number, finishSpeedMps: number,
    brake: number, motionComplete: boolean) {
  if (ageTicks === null) return { engine: 1, road: 0, brake: 0 };
  if (motionComplete) return { engine: 0, road: 0, brake: 0 };
  const blend = ease(ageTicks / 45);
  const speed = clamp01(Math.abs(speedMps) / Math.max(1, Math.abs(finishSpeedMps)));
  return { engine: 1 - blend * (.65 - .30 * Math.sqrt(speed)),
    road: blend * speed * .018, brake: blend * clamp01(brake) * speed * .012 };
}
