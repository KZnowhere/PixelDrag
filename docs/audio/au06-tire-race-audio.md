# AU06 — Burnout, Tire Slip & Racing Sound Effects

## Implementation

tireAudio.ts derives independent front/rear contact audio from authoritative wheel angular velocity, fitted radius and compound, longitudinal slip, speed, axle load (existing axleLoads) and slipPowerW. Zero contact load/work or negligible relative tread speed produces no skid noise. Legacy undefined slipPowerW uses a bounded proxy. Spin versus slide is an acoustic classification only; the non-driven axle can also slide under braking. FWD/RWD/AWD examples are telemetry fixtures, not new released vehicle conversions. Combined axle target gain capped at .10; four filtered channels (front, rear, road, brake) use one lazily created seeded stereo noise buffer split into independent channels. Road and brake respond during motion, including runoff, and stop at completion/pause/hide/dispose. No dependency on smoke, throttle, engine level or preset names. Tire compound tonal/gain coefficients are artistic approximations. No recorded tire asset added: AU01 Maxima clip has mixed gasoline engine content, and isolation/listening has not been verified. Procedural sound is provisional.

raceAudioCues.ts centralizes state-edge cues for pre-stage, staged, amber, green, red, finish and match result. Uses authoritative treeLights for Sportsman and Pro; result preferred over simultaneous finish, no replay on initial snapshot or unchanged state. Fixed terminal false start (red edge can coincide with runtime becoming paused) in 29dfa86. Race cues route through effects, capped transient voices (32), stop pending transients on pause/hide, preserve UI/music, engine, turbo and transmission systems. No changes to physics, game timing, catalog, economy, save data, rewards or prior audio binary assets. No new FWD conversion granted.

## Executed verification

Node 22 Vercel Sandbox:
- Exact corrected 29dfa86 checkout: lint and typecheck passed, 67/67 targeted audio/release tests across 7 files (14 AU06, 9 AU05, 9 AU04, 9 AU03, 19 AU02, 2 original, 5 release). Includes real contactPatch slip work, both axle fixtures, load/compound, lifecycle, and false start on terminal pause.
- 173/173 additional existing burnout, staging, tree, tire/wheel, postRace and runoff tests across 13 files at cedca9c. 240 distinct passing tests in the two targeted suites; not full repo test suite.
- Production build exit 0 at 733d242, and corrected 29dfa86 final build exit 0 (FINAL_BUILD_EXIT=0 after set -e). Static pages 10/10 on initial build. Browser smoke script lint passed.
- Chromium initially failed to launch due missing Linux shared libraries; installed dependencies separately, ldd missing count zero. At cedca9c the committed tire browser harness and previously blocked AU05 drivetrain harness both passed, combined command exit 0. The subsequent false-start fix changes cue selection only, not tested graphs.
- Tire browser fixture measured digital RMS: front-only .008285 (rear gain zero), rear-only .007616 (front gain zero), both .006999 (combined target gain .10). Moving rolling/brake .001839/.001102, no slip signal. Stationary road/brake zero; reset and completed runoff all three channels zero. These are simulated telemetry tests with real Web Audio graph, not full gameplay E2E or human listening.
- AU05 browser recheck: factory exhaust RMS .01010, header .01947; KD6 whine .00607 / shift .01268, KD4 whine .00663 / shift .01470; reset both zero; neutral silence and shift envelope termination checks passed. Resolves previous AU05 browser blocker.
- No real-device listening, isolated recorded tire/exhaust/turbo samples, mobile browser or full game regression approval claimed. Full AU08 gate remains open.

Draft PR #20 remains open. Preview disabled through AU07, no Actions dispatched, no automatic merge or production deploy. Sandbox stopped after validation. Next AU07 mechanical part integration and audio settings.
