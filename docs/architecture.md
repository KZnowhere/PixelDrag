# F01 — Project Architecture

## Scope
Next.js App Router, React, strict TypeScript, Phaser 3 client-only, npm / Node 22. Offline single-player planned; no account, database, production assets, simulation or persistent state yet.

## Boundaries
- src/app: web shell and host, never owns simulation state.
- src/game/domain: pure TypeScript, SI units, stable identifiers; no dependency on DOM, Phaser or presentation.
- src/game/presentation: maps domain snapshots into visual state. Phaser adapter and placeholder geometry are replaceable.
- Future domain modules (added when required): simulation, racing, parts, economy, progression.
- Future application modules: state, event dispatch, commands, persistence ports and settings. F02 owns the clock and store; F06 owns save implementation.

Dependency direction: app -> presentation -> domain; future application -> domain; domain has no upward imports. Renderer must not determine race outcomes. Use world coordinates in meters and presentation-only pixels-per-meter conversion. Vehicle faces right. Do not add final sprites before Functional Alpha.

## Verification
Run npm run lint, npm run typecheck, npm test, npm run build. Browser smoke: open home, verify one canvas and a side-view car; navigate/remount and verify canvas cleanup. CI checks configured; actual results must be recorded from CI. Browser smoke is not claimed until executed.

## Known limitations
Initial environment cannot reach npm registry, so lockfile generation and dependency-backed tests require CI or a network-enabled environment. CI publishes its resolved lockfile; commit that lockfile before declaring reproducible installation. Do not start F02 until F01 is reviewed and verification completes.

## F02 — Game State Management
One app-root GameProvider owns an isolated runtime. The application layer is pure TypeScript: immutable external store, typed EventBus and fixed-step clock. React uses useSyncExternalStore; Phaser reads the same snapshots and never advances simulation. A single requestAnimationFrame driver runs the fixed 60 Hz clock, with a 250 ms frame clamp and maximum 8 catch-up steps. Excess wall time is dropped and reported; this is a prototype safety policy, not yet competitive race timing. Hidden tabs discard frame baseline and fractional time rather than catch up. Manual pause preserves fractional simulation time; reset returns to a paused initial snapshot. Reentrant commands are rejected. Listener exceptions are reported without blocking other listeners (error reporters must not throw). Vehicle physics is intentionally not implemented. F03 navigation, F04 input, F05 player profile, F06 persistence, F07 settings remain out of scope.

F01 CI run 49071375054 passed install, lint, typecheck, tests and build; lockfile artifact exists but is not committed and browser smoke remains outstanding. F02 CI and browser verification must be recorded before declaring the phase verified. Smoke: start clock, check React and Phaser ticks progress, pause, confirm no advancement, reset, switch browser tabs and confirm no hidden-tab catch-up. Debug controls are temporary, not final navigation.

## F03 — Main Menu & Navigation
Next.js App Router owns URL history and routing: /, /play, /garage, /shop, /settings. Stable destination metadata and the screen lifecycle policy live in application/navigation.ts. One root GameProvider persists across client-side route changes. Leaving Play pauses the runtime without resetting its state; returning does not auto-resume. Play unmounts the Phaser host and uses the existing cleanup path; other routes do not instantiate Phaser. Unknown routes render a recovery screen and pause the clock. Full page refresh starts a fresh session until F06 persistence. Garage shows only read-only prototype data; Shop and Settings explicitly state their features are unavailable. No purchase, input binding, profile, save, settings or production art added.
Verification: existing CI plus route/policy unit tests. Browser checklist: open all destinations from menu and header, confirm URL/back/forward and active link; start clock in Play, navigate away and return (paused, same tick); verify canvas count is 1 in Play and 0 elsewhere; exercise direct links, unknown route, keyboard focus and 375px viewport. Browser results must be recorded separately.
