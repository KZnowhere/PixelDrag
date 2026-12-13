# PixelDrag — Development roadmap

Master Game Development Prompt section 31–32 supplies the authoritative P01–P16 IDs and titles. P03.1 and P06.1 are supplemental phases adopted in the revised roadmap, not original prompt milestones. Existing historical PR titles retain their old numbering. One phase per PR, sequential milestones; do not open P04 until PR #4 is integrated into main and its latest CI gate passes. No production artwork or backend during functional foundation.

## P01 — Game Foundation

Merged baseline; expanded master requirements remain open.

- F01 — Project Architecture
- F02 — Game State Management
- F03 — Main Menu and Navigation
- F04 — Input System
- F05 — Player Profile
- F06 — Save System
- F07 — Settings System
- F08 — Foundation Testing

## P02 — Vehicle and Engine Simulation

Merged; V01–V08 verified within existing scope.

- V01 — Vehicle Architecture
- V02 — Vehicle Catalog and Chassis Definitions
- V03 — Engine Simulation
- V04 — Torque Curves and Aspiration
- V05 — Drivetrain Architecture
- V06 — Transmission and Gearbox
- V07 — Engine and Drivetrain Conversion
- V08 — Vehicle Simulation Integration and Testing

## P03 — Physics and Traction

Implemented and CI-verified; integrated into main through PR #4.

- PH01 — Fixed-Timestep Simulation
- PH02 — Vehicle Longitudinal Dynamics
- PH03 — Wheel Torque and Angular Velocity
- PH04 — Tire Grip and Slip
- PH05 — Weight Transfer and Axle Loads
- PH06 — Aerodynamics and Rolling Resistance
- PH07 — Suspension and Braking
- PH08 — Physics Calibration and Regression Testing

## P03.1 — Physics Integration & Foundation Reconciliation

Added reconciliation phase; I01–I05 implemented, final CI 49082130013 passed; PR #4 merged.

- I01 — Branch Reconciliation
- I02 — Architecture Audit
- I03 — Simulation Clock Verification
- I04 — Regression Verification
- I05 — Roadmap Synchronization

## P04 — Burnout and Launch

PR #5 B01–B08 CI passed and merged at 764ab63d. Reuse P03 tire/thermal state and shared physics; define interruption and input policy before timing.

- B01 — Burnout State Machine
- B02 — FWD Burnout
- B03 — RWD Burnout
- B04 — AWD Burnout
- B05 — Tire Temperature and Wear
- B06 — Launch Control and Staging
- B07 — Christmas Tree and Reaction Timing
- B08 — Burnout-to-Race Integration

## P05 — Drag Racing Engine

R01–R08 final CI 49092591517 passed (360 unit, 31 E2E, one expected skip); PR #6 merged at c158b50d. See [race development](drag-racing.md). Consume B08 RaceStart and shared runtime without resetting launch state or double-stepping the crossing tick. Use exact distances 402.336, 804.672, 1609.344 m; finish interpolation, RT/ET, invalid-run policy.

- R01 — Race Lifecycle
- R02 — Quarter-Mile Racing
- R03 — Half-Mile and One-Mile Racing
- R04 — Track and Surface Configuration
- R05 — Race Timing and Checkpoints
- R06 — Racing HUD and Controls
- R07 — Results and Telemetry
- R08 — Race Engine Regression Testing

## P06 — AI Opponents

AI01 CI passed (372 unit, 31 E2E, one expected skip); AI02 CI passed; AI03–AI04 CI passed; AI05–AI06 CI passed; AI07 match integration and AI08 fairness calibration implemented, final CI pending in Draft PR #7. P06 final release gate pending. AI uses same physics and rules as player. See [AI architecture](ai-driver.md).

- AI01 — AI Driver Architecture
- AI02 — Opponent Vehicle Generation
- AI03 — AI Launch Strategy
- AI04 — AI Gear Shift Strategy
- AI05 — Seven Difficulty Levels
- AI06 — Opponent Archetypes and Tuning
- AI07 — AI Race Integration
- AI08 — AI Fairness and Difficulty Calibration

## P06.1 — Profile, Persistence & Transaction Foundation

Added dependency phase before ownership. F09–F13 CI passed; E01–E02 implemented in Draft PR #8, final CI pending; F14 and default provider cutover outstanding. See [profile persistence](profile-persistence.md).

- F09 — Profile Repository
- F10 — Multiple Local Profiles
- F11 — LocalStorage Save Provider
- F12 — Legacy Save Migration
- F13 — Progression Schema
- E01 — Economy Service
- E02 — Transaction Processing
- F14 — Profile & Transaction Testing

## P07 — Garage and Vehicle Ownership

Prototype garage exists; ownership and transactions pending. Reuse V07 fitment.

- G01 — Garage Architecture
- G02 — Owned Vehicle Management
- G03 — Vehicle Dealership
- G04 — Vehicle Purchase and Resale
- G05 — Vehicle Inspection and Comparison
- G06 — Engine and Drivetrain Conversion UI
- G07 — Garage Persistence
- G08 — Garage Integration Testing

## P08 — Parts and Customization

Pending; component effects feed shared physics.

- C01 — Parts Catalog Architecture
- C02 — Parts Shop
- C03 — Inventory System
- C04 — Engine Upgrade Components
- C05 — Transmission and Drivetrain Components
- C06 — Tires, Suspension, and Chassis Components
- C07 — Installation and Compatibility Validation
- C08 — Customization Regression Testing

## P09 — Tuning and Dyno

Pending; reuse existing engine/ECU/drivetrain models.

- T01 — Tuning Configuration Engine
- T02 — Transmission and Gear Ratio Tuning
- T03 — ECU, Fuel, Ignition, and Boost Tuning
- T04 — Differential and AWD Torque Split
- T05 — Suspension and Tire Pressure
- T06 — Dyno Simulation and Charts
- T07 — Tuning Presets and Comparisons
- T08 — Tuning Verification

## P10 — Economy and Progression

E01/E02 implemented earlier in P06.1; reuse the wallet and repository transaction service, extend atomically for purchases and rewards.

- E01 — Economy Service
- E02 — Transaction Processing
- E03 — Race Rewards and Multipliers
- E04 — Pricing and Upgrade Costs
- E05 — Player Experience and Reputation
- E06 — Career Unlocks
- E07 — Achievements and Personal Records
- E08 — Economy Balancing and Integrity Testing

## P11 — Game Modes and Career

Pending.

- M01 — Quick Race
- M02 — Practice Mode
- M03 — Career Mode
- M04 — Time Trial
- M05 — Tournament Mode
- M06 — Custom Race
- M07 — Race History and Statistics
- M08 — Complete Career Gameplay Verification

## P12 — Functional Presentation

Partial prototype renderer, audio preview and settings; placeholder graphics only.

- U01 — Side-View Rendering Architecture
- U02 — Modular Vehicle Renderer
- U03 — Track Renderer and Camera
- U04 — Race and Burnout Effects
- U05 — Audio System
- U06 — Responsive Desktop and Mobile UI
- U07 — Localization and Accessibility
- U08 — Presentation Integration Testing

## P13 — Final Game Foundation Verification

Pending full gameplay.

- Q01 — Architecture Audit
- Q02 — Vehicle Simulation Calibration
- Q03 — AI Difficulty Calibration
- Q04 — Economy and Progression Balancing
- Q05 — Save Migration and Recovery Testing
- Q06 — Performance Optimization
- Q07 — Complete End-to-End Regression Suite
- Q08 — Functional Foundation Release Candidate

## P14 — Final Pixel-Art Graphics

Deferred until P13 passes. Final modular art, tracks, animation and UI.



## P15 — Google Authentication and Cloud Save

Deferred until P13 passes. Google OAuth, account linking, migration, conflict handling and cloud security.



## P16 — Advanced Online Features

Deferred until P13 passes. Leaderboards, ghosts, challenges, multiplayer and community; local saves are untrusted for online competition.



## Dependency and data rules

- P04/P05 must consume existing tire temperature, wear and powertrain state; define shift-edge disposition, interruption eligibility and timestamped input handling before competitive times. See [architecture audit](physics-architecture-audit.md) and [clock policy](simulation-clock-policy.md).
- P06.1 introduces ProfileRepository, SaveProvider and LocalStorageSaveProvider; preserve IndexedDB v2 as migration source and verify recovery, revisions, profile isolation and idempotent transactions. LocalStorage has no native multi-key transaction; design an atomic document commit with explicit cross-tab coordination/conflict tests rather than claiming transactional safety by default. Retain original balances; new profiles target 15,000 in-game cash only when the economy service is introduced. No migration or balance change in PR #4.
- P06.1 covers avatar and creation/last-played dates, reputation, owned vehicles/parts, active vehicle, builds, tuning presets, race history/records, achievements, unlocks, settings and schema version. Future cloud interfaces may be defined, not fake login/sync. Gameplay domain must not directly access LocalStorage.
- F03 expanded menu, F04 advanced bindings, F07 driving modes and accessibility remain open, scheduled with gameplay-dependent phases and P12. P13 requires complete playable loop without final artwork.
- No duplicated E01/E02 implementation in P10; extend the earlier service. No automatic progression award before authoritative result/transaction integration.
- Physical-device FPS, sound, touch and long-session resource checks remain outstanding. Automated regression is not empirical vehicle calibration.
