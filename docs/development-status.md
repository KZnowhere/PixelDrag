# Development status — 2026-12-14

PR #9 merged the [A01–A16 visual overhaul](visual-overhaul.md). [Gameplay V2](gameplay-v2.md) tracks M01–M16 on top of that work, including the existing eleven cars, the class system, event rules, wallet settlement and local regression evidence.

The [master roadmap](development-roadmap.md) uses P01–P16. Earlier PR titles retain their original numbering. The table separates merged work from changes under local review.

| Phase | Implementation / verification | Integration / remaining work |
| --- | --- | --- |
| P01 Foundation | F01–F08 baseline passed | PR #1 merged. P06.1 added multiple profiles and local persistence. |
| P02 Vehicle and engine | V01–V08 passed (147 unit, 15 E2E passed, 1 skip; CI 49079065737) | PR #2 merged; stock preview only, conversion logic not ownership UI |
| P03 Physics | PH01–PH08 passed (158 unit, 16 E2E passed, 1 skip; CI 49079578899) | PR #3 reconciled through merged PR #4 (9fd172ea) |
| P03.1 Integration | I01–I05 implemented; final CI 49082130013 passed | PR #4 merged into main at 9fd172ea |
| P04 Burnout and launch | B01–B08 CI passed | PR #5 merged at 764ab63d; final CI 49086219821 passed |
| P05 Racing | R01–R08 final CI passed (360 unit, 31 E2E, one expected skip) | PR #6 merged at c158b50d; CI 49092591517 |
| P06 AI | AI01–AI08 integrated. Local calibration and the head-to-head browser run passed. | PR #7 merged at 2d18741 |
| P06.1 Profile and transactions | LocalStorage, migration and wallet integrated. Local browser recovery and stale-write checks passed. | PR #8 merged at 9dc1495 |
| P07 Garage | Local ownership, selection, purchase and conversion quotes | Partial coverage on the visual branch |
| P08 Customization | Local style previews, compatible parts and installation | Partial coverage on the visual branch |
| P09 Tuning | Local tuning, preset and crank dyno | Partial coverage on the visual branch |
| P10 Economy | Merged wallet plus local purchases and spare sales | Reward settlement pending |
| P11 Modes and career | Local time slips, PB and recorded achievements | Full career progression pending |
| P12 Presentation | Local scene shell, controls, audio and settings | Additional localization and device checks pending |
| P13 Release verification | Local regression results available | Release verification open |
| P14 Final pixel art | A01–A15 implemented on the dedicated local branch | A16 Chromium checks passed. Other engines and hardware remain open. |
| P15 Google authentication/cloud | Deferred | After P13 |
| P16 Advanced online features | Deferred | After P13 |

## Historical integration baseline

Main: 93145453206e1020dc7931a6c4532970549255e5. I01 two-parent integration dd3f9f67 preserved P03 source contents. I01 CI 49081456550 passed. I02 audit 53b2d726 records ten findings. I03 code commit 6c3fbc13378b387965ca0e5b36be151b1008faf0 passed CI 49081761564 (165 Vitest tests in 25 files; 16 Playwright passed, 1 expected WebKit CDP skip, zero failures). I04 verified completed logs; [regression report](integration-regression.md). I05 synchronizes this document, README and roadmap. This is documentation-only relative to tested code; latest PR head still requires CI confirmation. Historical integration checkpoint; PR #4 subsequently merged at 9fd172ea after CI 49082130013 passed.

## Current runtime and outstanding requirements

The local build drives the selected stock or owned vehicle through the shared powertrain and tire simulation. The [clock policy](simulation-clock-policy.md) retains a 60 Hz step with up to eight steps per advance. The race scene draws at 60 or 30 updates per second under the corresponding display settings.

The active profile uses LocalStorage. A new profile starts with 15,000 credits. Migration retains legacy balances and preserves the original IndexedDB data. The next verification work is listed in the [visual report](visual-overhaul.md#open-verification-and-feature-boundaries).

## Historical milestone notes

The following entries describe results and limitations at the time of the original milestones, not current pending status. Later integration supersedes old next-milestone and CI references.

## V02 verification

Eleven fictional stock vehicles resolve through the shared registry. Four platforms define engine-bay limits, suspension and compatible layouts. The Garage displays the selected chassis and platform. Updated files are the vehicle definitions, catalog, stock data, platform definitions, garage panel, catalog tests and desktop garage regression. The Node 22 run passed lint, strict type checking, 117 Vitest cases, a production build and both targeted desktop Chromium scenarios. Stock parts remain fixed until V07. Next milestone is V03 engine simulation.

## V03 verification

The pure powertrain/engine module integrates crank inertia, load, friction, throttle and heat. It derives watts from crank torque and angular speed. Stock definitions supply atmospheric torque curves, thermal reliability and response parameters. The registry freezes curves on ingestion. Angular acceleration and thermal limits are simplified engineering estimates. Engine, catalog and definition files and engine unit tests changed. Lint, TypeScript and all 121 unit tests passed. V04 adds forced induction and ECU control.

## V04 verification

The engine and stock definitions now use pressure in pascals, engine-specific spool response, mixture and ignition maps and torque and RPM limits. Induction tests cover all six aspiration modes, load response, lift and ECU protection. Calibration is fictional and steady-state manifold response approximates compressor behavior. Local lint, strict type checking and all 123 unit tests passed. Next milestone is V05–V08.

## V05 verification

The drivetrain module and its tests model signed front and rear torque, shaft capacity, center coupling, split-grip differential limits, rotating inertia, losses and assembly mass. The differential model approximates locking as bounded torque transfer. Wheel dynamics follow in P03. Local lint, strict type checking and all 128 unit tests passed. Next milestone is V06–V08.

## V06 verification

Transmission definitions and stock vehicles include five gearbox types. The transmission module and tests cover signed gearing, manual clutch and missed shifts, automatic strategy, downshift protection, shift cuts and converter multiplication. Converter slip is modeled without hydraulic transients. Local lint, strict type checking and all 131 unit tests passed. Next milestone is V07–V08.

## V07 verification

Mechanical packaging and gearbox fitment are part of each stock definition. The registry resolves converted mass, axle loading and driveline. The pure conversion service returns the new configuration and cash together after fitment, kit and funding checks. Engine and gearbox acquisition belongs to garage inventory in P07. Unit tests cover AWD conversion from both FWD and RWD, funds, missing hardware, swap fit, cooling and torque capacity. Local lint, strict type checking and all 134 unit tests passed. Next milestone is V08.

## V08 integration

The assembly module couples crank load to shaft output. Play uses the app-root clock, current input frame and stock configuration. Selection, pause, reset and save hydration retain their existing semantics. Axle torque is observable in Play with the vehicle held stationary. The runtime, diagnostics, garage copy, assembly, runtime tests, swap tests and desktop Play regression changed. All 147 unit tests passed, including eleven stock assemblies and a 30/144 Hz equivalence check. Browser verification is tracked on draft PR #2. The next dependency is P03 road dynamics.

## PH01

Extend the existing fixed-step clock to retain sim time across delayed race frames. The focused Vitest run passed 13 cases in src/game/application/runtime.test.ts and strict type checking passed. Next milestone is PH02.

## PH02

Integrate longitudinal motion from signed net force and configured mass. The focused Vitest run passed 1 cases in src/game/domain/physics/longitudinal.test.ts and strict type checking passed. Next milestone is PH03.

## PH03

Integrate axle angular speed, braking torque and signed wheel slip. The focused Vitest run passed 1 cases in src/game/domain/physics/wheel.test.ts and strict type checking passed. Next milestone is PH04.

## PH04

Limit tire contact impulse by compound, load, pressure, temperature and wear. The focused Vitest run passed 1 cases in src/game/domain/physics/tire.test.ts and strict type checking passed. Next milestone is PH05.

## PH05

Compute front and rear normal loads from acceleration and chassis geometry. The focused Vitest run passed 1 cases in src/game/domain/physics/loads.test.ts and strict type checking passed. Next milestone is PH06.

## PH06

Apply atmospheric drag and signed rolling resistance to longitudinal motion. The focused Vitest run passed 1 cases in src/game/domain/physics/resistance.test.ts and strict type checking passed. Next milestone is PH07.

## PH07

Model damped suspension travel and independently proportioned axle brakes. The focused Vitest run passed 1 cases in src/game/domain/physics/suspension.test.ts and strict type checking passed. Next milestone is PH08.

## PH08 calibration and regression

Play samples the same controls into a coupled engine, clutch, wheel, contact patch and chassis simulation. Controlled tests fix chassis mass, gear ratios, engine, driveline efficiency, inertia and tires while switching the driven axles and surface grip. They cover acceleration, braking and neutral rest. Calibration exposed rapid automatic upshifts during wheelspin. Bounding the physics substep to 1/240 s, cutting throttle during automatic shifts and checking shaft speed before an upshift corrected the behavior. The stock turbo RWD simulation crossed 402 m between 15 and 16 s on a dry strip with automatic shifts.

Files changed include the physics modules under src/game/domain/physics, the clock, Play runtime, engine/transmission coupling, HUD, placeholder renderer, tests and the browser launch scenario. Strict type checking, lint and 158 unit tests passed. Physical coefficients describe fictional vehicles. The next phase is P04 burnout and launch.

## B01 — Burnout State Machine

Implemented on feat/burnout-launch. Six immutable states (idle, ready, active, completed, skipped, cancelled); prepare only while paused at near-rest (speed <= 0.1 m/s and axle omega <= 0.5 rad/s), active uses existing stepVehicle and input. Provisional 600-tick / 10-second cap; manual completion, skip before start, cancellation, interruption and reset handling. Clock can stop mid-batch at terminal transition; terminal snapshot remains frozen until explicit reset or vehicle change/restore. No new heating math, axle assist or race staging. Save v2 unchanged. Unit/runtime and browser tests added; latest CI must pass before marking B01 verified.

B02–B04: active burnout uses rated axle brake routing from resolved drive assembly; FWD rear, RWD front, AWD both. No rear-only AWD mode without compatible parts, no independent tire heat model. B01 CI 49082616870 passed; latest regression pending.

B05/B06: compound-specific readiness and slip-power smoke feedback, physical staging zones, optional ECU two-step and bounded practice launch. B02–B04 CI 49083076320 passed; latest full regression pending. Stock tires only in preview; actual race tree and handoff pending.

B07: Sportsman and Pro tree, physical departure RT, red light, cancellation and bounded practice launch; B06 final CI 49083831160 passed. B07 full regression pending. No race ET, ranked results or rewards.

B08: explicit race handoff preview consumes valid B07 crossing, preserves complete immutable launch state and continues shared physics without practice limit. Red light/interruption cannot produce a valid start. B07 final CI 49085340679 passed (233 unit, 22 E2E, one skip). P04 final regression pending. P05 owns actual race lifecycle, track geometry, ET/checkpoints and results.

P05 sequential restart: R01 only. Combined implementation archived at 4ed8d167 (archive/p05-batched-r01-r08); prior browser locator failure noted in [race development](drag-racing.md). Main remains 764ab63d.

R02: R01 CI 49087520558 passed (255 unit, 23 browser, one expected skip). Single fixed quarter-mile finish at 402.336 m from departure beam, basic interpolated ET and terminal runtime integration. Current-head verification pending; R03–R08 not started.

R03: R02 final CI 49087845842 passed (264 unit, 23 browser, one expected skip). Selectable quarter/half/one mile, same finish detector and physics, locked configuration. Final regression pending; R04–R08 not started.

R04: R03 final CI 49088529515 passed (273 unit, 24 browser, one expected skip). Six tracks, immutable road selection, actual surface/ambient physics and thermal exchange; final regression pending. R05–R08 not started.

R05: R04 final CI 49088998286 passed (287 unit, 25 browser, one expected skip). Shared interpolation, RT/ET/total, applicable checkpoint splits and 66-ft average trap speed. Current-head regression pending; R06–R08 not started.

R06: R05 final CI 49089535036 passed (297 unit, 26 browser, one expected skip). Runtime-backed functional cockpit, shared keyboard/touch control owner, quick tree start and pause/abort, responsive diagnostics. Current-head verification pending; R07–R08 not started.

R07: R06 final CI 49091007045 passed (303 unit, 29 browser, one expected skip). Session-only race results and bounded fixed-tick telemetry; current-head verification pending. R08 not started.

R08: R07 final CI 49091892732 passed (309 unit, 30 browser, one expected skip). Matrix and full browser regression added; see [P05 regression gate](p05-regression.md). Final verification pending. No merge or deployment.

AI01: [driver architecture](ai-driver.md) with deterministic decisions, validated command boundary and isolated same-physics fixed-tick adapter. No live opponent integration yet. Final CI pending.

AI02: AI01 CI 49094084492 passed (372 unit, 31 E2E, one expected skip). Seeded opponent generation, validated stock or explicit candidate configurations, independent participant factory; latest CI pending. No difficulty balancing, live match or economy changes.

F09: storage-independent profile repository with validated v2 save payloads, per-profile backups and optimistic revision contract. Existing production IndexedDB and profile flow unchanged. See [profile persistence](profile-persistence.md).
