# FL01 — Finish line detection and accurate timing

Base: dbafb53a82fcf92cde6bd503da254c4c9e592cf6

## Audit
- The existing forwardBeamCrossing/raceDistanceFinish functions already interpolate the forward beam crossing on the fixed simulation timeline, including crossing speed. TimedRaceFinish, splits and terminal RaceState are frozen. The measured 66-foot trap zone is separate from instantaneous finish speed. No replacement timing engine is needed.
- The player stopped visually because runtime.ts paused on handoff completion and skipped physics for terminal player lanes during a running AI match. Strip.tsx also replaced the track canvas with the slip immediately.
- FL01 introduces a temporary 60-fixed-tick coast for the player after the finish snapshot. It neutralizes inputs and continues the actual stepVehicle path without snapping position, zeroing speed or changing official ET/telemetry. The race result is recorded and settled using the existing rules, and the slip is deferred until the coast and match end. The final position is not necessarily at rest; FL02/FL03 will replace the bounded compatibility window with the proper lifecycle and physical braking/runoff.
- AI race timing is independent as before. Full opponent post-finish movement remains FL07. No reward redesign or new save fields.

## Verification
- Added exact-contact/re-crossing tests for all supported distances, real-pedal post-finish motion and immutable telemetry/event assertions, and updated head-to-head runtime assertions for the compatibility coast.
- Source audit only in this environment: repository clone and dependency installation are unavailable (network/DNS). Local lint, TypeScript project check, Vitest, build and Playwright have not been executed. Do not treat the milestone as verified until these are run.
- The existing Foundation CI triggers on pull requests. This commit uses [skip ci] to avoid spending Actions quota. No workflow changes, manual CI run, merge or production deployment.
