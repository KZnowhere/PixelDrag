# P05 R08 — release gate
Baseline R07 head 1c8ef61d: CI 49091892732 succeeded, 309 unit tests in 41 files, 30 browser E2E, one expected skip (mobile WebKit CDP-specific test). R08 is regression only in existing Draft PR #6.
 
## Coverage
- 54 physical runtime scenarios: representative stock RWD, FWD, AWD diesel × six tracks × three exact distances, using actual input commands and shared physics, no injected state. One additional completed-burnout RWD quarter-mile scenario verifies physical state references across burnout/staging. This is not coverage of every catalog model or aftermarket configuration.
- Existing lifecycle, practice/red-light/abort/timeout, lock/reset, save and event tests retained. Every matrix finish verifies split order, trap formula, actual terminal snapshot, no further catch-up, RT/ET separation, exact distance, immutable launch state, bounded telemetry, original profile. Per sampled tick compare captured values to authoritative runtime vehicle, powertrain and consumed input.
- Browser scenario drives production controls with Playwright virtual browser time, not a direct runtime injection. Quarter-mile finish, real results table, channel switching, sample inspection and reset. Browser virtual time does not establish real device latency.
- Existing desktop/mobile tests cover input, navigation and guards, including Chromium/WebKit emulation. Actual multi-touch hardware, FPS, CPU and heap budgets, device thermal behavior, ranked input replay and physical calibration remain unverified. Bounded sampling/event buffers tested; no hard CPU/heap performance claim.
 
## Gate
Latest-head lint, typecheck, unit, production build and full E2E must pass. Do not merge, deploy or start P06. Record failures honestly; no disabled checks or reduced assertions to obtain green status. R08 CI pending at authoring.
