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
