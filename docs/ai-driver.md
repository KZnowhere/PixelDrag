# P06 — AI01 driver architecture

Baseline PR #6 merged at c158b50d. CI 49092591517: 360 unit tests, 31 browser tests, one expected skip. PR #7, feat/ai-opponents. Master Prompt §16 requires seeded reproducibility and identical vehicle physics, no speed/position/time override.

## Boundaries
- DriverObservation is an immutable scalar snapshot of the participant's own vehicle, engine, gearbox, tires, track/distance and phase/signal. DriverPolicy is a pure function of observation and a deterministic random draw; no player progress, renderer, wall time or result input.
- DriverState stores explicit unsigned 32-bit PRNG state and tick. One Mulberry32 draw per decision tick, including seed zero. No hidden global random state. Same seed, configuration, track and pure policy produce identical fixed-tick results.
- Commands are only throttle/brake/clutch in [0,1] and zero or one shift edge per tick; reject malformed commands before physics. Copy whitelisted fields so extra runtime controls or arbitrary speed/position cannot pass through. Pure policies are an internal TypeScript contract, not a sandbox for untrusted scripts.
- AI participant adapter resolves an explicitly supplied vehicle configuration using the existing fitment registry, locks the existing road, initializes cold parked state, and calls the same stepVehicle with STEP_MS/1000 and manual command mode as P05. Separate snapshots for each participant, no additional timer, no injected physical state, no changes to player runtime. The adapter is standalone free-drive only in AI01. Host scheduling and shared pre-race/finish rules will be wired in AI03/AI07; phase/signal fields currently reflect freeDrive/idle. Neutral safe policy and scripted tests are not finished racing strategies.
- Tests compare actual player runtime and AI adapter state at each tick with identical binary inputs across RWD, FWD and AWD diesel; verify deterministic replay, isolation, valid commands, unknown configuration and invalid seeds. No AI match, winner, selection, generated car, launch/shift strategy, seven difficulty levels, archetype, reward, save schema or graphics in AI01.

AI02–AI08 remain pending. Latest CI must pass before next milestone. No merge or deployment.
