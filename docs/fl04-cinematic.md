# FL04 — Cinematic Camera, Animation & Audio

- Renderer-only cinematic framing follows the fixed simulation tick after the official finish. Smooth 60-tick easing changes horizontal framing and zoom modestly, with portrait/landscape bounds. Course and both vehicles share the same camera projection. Atlas scrolling retains its original scale to avoid zoom-induced reverse movement. Reduced-motion settings, system preference and simple graphics retain normal framing.
- Skip cinematic is a presentation-only button for the current immutable finished race. It returns the normal camera without pausing, skipping physics, resetting timing or affecting settlement. The existing Slip still waits for actual motion and match completion; results overlay is FL05.
- Existing vehicle artwork, wheel animations and custom parts remain intact. Advance animation only on actual vehicle snapshot changes, use fixed-step duration, show actual brake command lights even with simple graphics, suppress post-finish camera shake.
- Synthesized engine tones remain driven by RPM/load; smoothly attenuate with shutdown speed and add subtle rolling/braking layers. Respect existing mute/volume, visibility and pause. Prefer the outcome chord when finish and match completion coincide. No new external audio assets.
- No race physics, save schema, catalog, economy, AI runoff or deployment changes. FL07 owns AI post-finish motion.

## Verification
Node 22 isolated tests against cinematic.ts: 3 passed, 0 failed. Standalone strict tsc passed. Git blob verified against the locally tested module. Added Vitest cinematic and projection regression cases, not run here. Local git ls-remote fails DNS resolution of github.com, so full repository lint, typecheck, Vitest, Next build and browser/audio/visual acceptance remain pending. Keep Draft; [skip ci]; leave vercel.json preview hold intact until FL08.
