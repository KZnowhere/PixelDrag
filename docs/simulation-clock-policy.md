# I03 — Simulation clock policy

## Active simulation
One app-root requestAnimationFrame driver advances the runtime at 60 Hz. Physics subdivides each tick into bounded steps up to 1/240 s. Runtime explicitly defaults to retain mode; the low-level drop mode remains available for explicit noncompetitive use and legacy regression. Each advance processes at most 8 ticks (about 133.33 ms of simulation). Outstanding steps and fractional time remain pending, even after a long visible frame. Advance with zero delta can drain outstanding ticks in bounded batches; no skipped simulation ticks in uninterrupted retain mode. elapsedMs derives from tick count, not render FPS or browser wall time. getClockStatus and advance results expose pending steps and milliseconds. Legacy drop mode publishes timeDropped.

## Interruptions
Manual pause or hidden-tab transition discards outstanding time and clears input; clockInterrupted publishes reason, tick and discardedMs, even when a running session has no pending debt. Visibility only processes the hidden transition; resume resets the frame baseline, never replays hidden elapsed time. Pause-on-blur preference remains supported; a visibility interruption and subsequent pause may each emit a signal. Reset, vehicle selection and restore start a fresh simulation and clear debt. Ordinary profile/settings changes no longer reset the RAF baseline. Paused time is not accumulated.

## Fairness limits
Retained debt is simulated using input at execution time, not timestamped historical input. This is deterministic for equivalent tick inputs but not proof of real-time replay equivalence. Race session must decide interruption/backlog eligibility and timestamped input handling in P04/P05; never award ranked times simply because retained mode is enabled. No race state machine, ET/RT, or finish timing introduced here. Physical device FPS and sustained backlog profiling remain outstanding.

## Verification
Retain/drain, frame cap, real vehicle/engine state equivalence, explicit pause/visibility interruption, reset/restore, fractional step, and progress preservation tests. Existing legacy drop and foundation tests preserved (runtime drop test now explicitly requests that mode). I04 owns final regression gate.
