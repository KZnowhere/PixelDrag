# FL03 — Runoff Area & Vehicle Deceleration

- Replaces FL01's 60-tick forced presentation cutoff with a 30-tick coast, progressive 45-tick brake ramp, and actual chassis/wheel rest detection. The vehicle uses its existing fixed-step powertrain, brakes, tires, suspension and road resistance. Pedal/shift input is ignored after finish. A forward-only braking substep integrates to the zero-speed crossing to avoid numerical reversal at rest; ordinary race and free-drive integration are unchanged.
- Uses a conservative speed/brake/road-grip-based runway estimate, extended as necessary, rendered with post-finish distance markers. No physical barrier or position clamp. The procedural road continues beyond the timing beam.
- PostRaceState distinguishes stopped, interrupted and timeout; 120 seconds is a fault guard, not a claimed physical stop. Results readiness, ET, trap, telemetry, winner and existing economy settlement remain independent. The old full-screen slip appears after motion and match completion. FL05 will implement a results overlay. Opponent braking remains FL07.
- FL03 only; no camera, audio, reward, catalog, or save schema changes.
- Preview hold: vercel.json disables automatic deployment for feat/post-race-cinematic only. Keep this rule through FL07; remove it in FL08 before requesting a preview. main and other branches retain their existing behavior. No manual deploy, no merge. Commit uses [skip ci].

## Verification status
Added policy, lifecycle, physical vehicle and runtime regression tests. Full repository execution is blocked by DNS resolution of github.com in the local environment. No claim of passing integration, Playwright, build, lint or full project typecheck. See PR for isolated verification if executed.
