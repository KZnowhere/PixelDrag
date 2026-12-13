# Development status

The master roadmap supplies the milestone IDs below. PR #2 originally called the engine milestone V02. On this roadmap V02 covers stock chassis content and V03 covers engine simulation. Existing PR and commit descriptions retain their original numbering.

| Phase | Completed | Partial | Pending | Blocked verification |
| --- | --- | --- | --- | --- |
| P01 Foundation | F01–F08 within the scope merged in PR #1 | Expanded menu, multi-profile LocalStorage and advanced settings from the master brief | Gameplay-dependent menu actions and control bindings | Physical-device checks require devices |
| P02 Vehicle and engine | V01–V08 (PR #2, CI 49079065737) | — | — | — |
| P03 Physics | PH01–PH07 | PH08 integration implemented, browser CI pending | — | — |
| P04 Burnout and launch | — | — | B01–B08 | — |
| P05 Racing | — | — | R01–R08 | — |
| P06 AI | — | — | AI01–AI08 | — |
| P07 Garage | — | G01 read-only garage | G02–G08 | — |
| P08 Customization | — | — | C01–C08 | — |
| P09 Tuning | — | — | T01–T08 | — |
| P10 Economy and progression | — | — | E01–E08 | — |
| P11 Modes and career | — | — | M01–M08 | — |
| P12 Presentation | — | U01, U02, U05–U07 prototype renderer, audio preview and settings | U03, U04, U08 | — |
| P13 Release verification | — | — | Q01–Q08 | Requires integrated gameplay |

PR #1 merged at bbe1f93. The GitHub Actions verification job passed on its final head. Draft PR #2 began with V01. Its verification run 49077140840 completed successfully at dd43fbd.

## Integration work identified at audit

- Profile persistence currently stores one v2 save in IndexedDB. Introduce profile selection and a validated LocalStorage provider with legacy import before ownership and economy write new data. Preserve recovery and revision checks.
- The starting balance is currently 10,000 credits. Set the 15,000 default for new profiles through the economy service. Existing saves retain their balances.
- The clock currently drops excess catch-up time and the renderer observes a stationary vehicle. Race timing needs a fixed-step domain clock and finish-line interpolation.
- Production artwork, authentication and online play belong after P13.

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
