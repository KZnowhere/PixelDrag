# VC01 — Vehicle catalog and dependency audit

Status: static audit completed; executable baseline verification blocked in the current environment. VC02–VC08 are not started.

Baseline: `main@163c35978783105befcc20f339e20ef269ea7d56`. This is an audit-only milestone: no gameplay, assets, save schema, or production catalog changes.

## Scope and method

Inspected the complete Git tree (not truncated) and read the catalog, chassis/platform definitions, runtime, purchase flow, rendering manifest, AI selection/difficulty, career, cup, save/progression paths and representative tests at the pinned commit through GitHub. A local Git clone failed because the execution environment could not resolve github.com. No local lint, type check, unit, build, E2E or visual tests were run. Historical results in development-status.md are not fresh verification. This is a static dependency review, not an exhaustive runtime trace or an inventory of all player saves.

## Existing content inventory

All eleven entries in src/game/domain/vehicles/stock.ts are fictional prototype/temporary catalog content. The three legacy visualAssetId values are not proof that no rendering work exists: the current procedural art manifest generates eleven category-specific profiles and uses 48 pixels per meter. Preserve this rendering infrastructure.

| Vehicle ID | Category ID | Stock drive | Legacy visualAssetId | Disposition |
| --- | --- | --- | --- | --- |
| prototype-rwd | coupe | RWD | placeholder-coupe | Legacy/test only |
| prototype-fwd | hatchback | FWD | placeholder-hatchback | Legacy/test only |
| prototype-awd-diesel | diesel-truck | AWD | placeholder-pickup | Legacy/test only |
| vector-saloon | sedan | FWD | placeholder-hatchback | Legacy/test only |
| arc-sport | sports | RWD | placeholder-coupe | Legacy/test only |
| iron-eight | muscle | RWD | placeholder-coupe | Legacy/test only |
| flare-gt | supercar | RWD | placeholder-coupe | Legacy/test only |
| apex-r | hypercar | AWD | placeholder-coupe | Legacy/test only |
| mesa-pickup | pickup | RWD | placeholder-pickup | Legacy/test only |
| foundry-68 | classic | RWD | placeholder-coupe | Legacy/test only |
| rail-special | drag | RWD | placeholder-coupe | Legacy/test only |

Existing registry includes 5 engines, 7 transmissions, 4 platforms and 11 categories. Retain category IDs (including distinct pickup and diesel-truck), common component definitions, platform fitment and validation. Do not rename these persisted IDs during cleanup. Kairo D300 (kairo-d300-ec-2026) is reserved for a separate content PR, not yet a released vehicle. Use existing diesel-truck category ID for this planned vehicle unless a separately reviewed migration changes the taxonomy.

## Dependency map and risks

Paths below are relative to repository root. Priority P0 means potential startup, persistence or transaction failure; P1 means unavailable feature or incorrect production exposure; P2 means maintainability/verification.

| Priority | Path / symbol | Finding | Required follow-up |
| --- | --- | --- | --- |
| P0 | src/game/domain/vehicles/catalog.ts: createVehicleRegistry, vehicleRegistry, DEFAULT_VEHICLE_ID | Registry throws on empty input, singleton is built from prototypeCatalog and default is prototypeVehicle.id. Resolution throws on unknown IDs. | VC02–04: separate resolvable legacy/test definitions from released availability; allow zero released entries; don't destroy resolver data. |
| P0 | src/game/application/runtime.ts: initialGameState, stockPowertrain, selectedVehicleId, selectVehicle, updateGarage | Runtime requires a string default and resolves its stock powertrain even while parked; reset and profile updates carry selection. | VC02/05: explicit no-playable-vehicle state, guard all race/selection/preview entry; avoid phantom defaults or synthetic vehicles. |
| P0 | src/game/presentation/vehicles/VehicleCatalogPanel.tsx: useSelectedVehicle | Hook unconditionally resolves selected ID. | VC05: nullable state and guarded callers (Garage, Store, PlayPreview). |
| P0 | src/game/presentation/vehicles/Store.tsx | Module-level cars=listVehicles(); filtered model uses index modulo models.length and dereferences model.id. Even empty filters need handling. | VC02/05: released query + empty-safe model/pager, disable invalid buy/compare, no modulo zero. |
| P0 | src/game/presentation/vehicles/Garage.tsx; navigation/PlayPreview.tsx; racing/Strip.tsx | Garage stock fallback and catalog preview, play preview uses required hook, Strip resolves selected ID and class pools. | VC05: explicit empty and legacy states, no stock fallback into normal gameplay. |
| P0 | src/game/domain/store.ts: acquire, price, compatible, validateInstalled; workshop.ts: active, fitted | acquire resolves any catalog ID; prices keyed by category; fitted uses stock fallback. | VC02/04: enforce availability at transaction boundary, preserve compatible parts and legacy resolution; test direct calls not only hidden UI. |
| P0 | src/game/domain/progression.ts: configuration, parseProgression; application/save/schema.ts; application/profiles/repository.ts, migration.ts | Save v2 / progression v1 validates owned configurations with strict resolver. Builds and tunes refer to owned records. Legacy migration copies parsed docs into profile repository. | VC06: preserve historical resolver IDs and current/backup/import parsing; no silent delete/refund/replacement; versioned idempotent migration only if needed. |
| P0 | src/game/application/bracket.ts: enterCup; domain/cup.ts: qualifies, parseBracket | Seven AI entries sample pool with modulo pool.length; persisted bracket validates cars/rules. | VC07: empty eligibility check before fee/field creation; explicit legacy active-event policy; no lost paid entry or corrupted save. |
| P1 | src/game/domain/ai/difficulty.ts: entry, mid, high, difficultyConstraints | Static prototype ID allowlists reject unknown new IDs; all difficulty pools depend on legacy vehicles. | VC07: released pool and data-driven build eligibility; maintain seven driver profiles and rewards; no hidden speed boost. |
| P1 | src/game/domain/ai/opponents.ts: eligibleOpponentVehicles, generateOpponent; application/ai/difficultyOpponent.ts, match.ts; domain/ai/archetypes.ts | Default pool is all registry stock definitions; fixed vehicles and supplied configurations use resolver; empty pool throws. Archetype filters may yield no match. | VC07: production eligibility separate from resolution, validate fixed/explicit entries, no-opponent UI, allow multiple builds of a single released car where valid. |
| P1 | src/game/domain/career.ts: rivals, challenge, validateInvitation; presentation/vehicles/Events.tsx | Seven rivals reference legacy IDs directly: vector-saloon, prototype-fwd, prototype-awd-diesel, iron-eight, apex-r, flare-gt, rail-special. UI resolves names without checking availability. | VC07: gate invitations and event display until eligible released builds exist; preserve history/unlocks; no silent rebinding of saved invitations. |
| P1 | src/game/domain/goals.ts: goals, completeGoals, redeemBlueprint; presentation/vehicles/Events.tsx | Collection target counts registry; blueprint-arc grants arc-sport after three wins. UI names Arc RS explicitly. | VC07: release-aware collection; suspend unavailable blueprint redemption while retaining earned entitlement; no fake reward or unauthorized grant. |
| P1 | src/game/presentation/art/manifest.ts, Car.tsx, car.ts | Procedural manifests generated for all resolved vehicles by category, assetId midnight-<category>; Car fallback directly references prototype-rwd. | VC03/05: unique per-vehicle asset IDs and explicit legacy/test rendering; preserve 48 ppm, anchor calculations and reusable layers; no production prototype fallback. |
| P1 | src/game/presentation/vehicles/Garage.tsx | Engine/transmission shop reads prototypeCatalog.engines/transmissions directly. | VC03: move shared components behind appropriate registry interface, not remove all parts with chassis. |
| P2 | src/game/domain/vehicles/definitions.ts, platform.ts, fitment.ts | No release status in chassis definition; bodyStyle union only hatchback/coupe/pickup; utility platform supports RWD/AWD only. | VC03/04: typed package/lifecycle, explicit availability checks; do not promise FWD diesel conversion until mechanically modeled. |

## Test impact

Existing tests are regression evidence, not content to discard. Representative direct dependencies:
- domain/vehicles/catalog.test.ts asserts current default mass, three drivetrains and all stock definitions; application/vehicleSelection.test.ts asserts prototype default, transitions and save isolation.
- domain/vehicles/fitment.test.ts, domain/physics/vehicle.test.ts, domain/powertrain/* tests, application/powertrain.test.ts, domain/ai/opponents.test.ts, application/ai/* tests: retain mechanical coverage using explicit fixtures rather than production defaults where necessary.
- domain/goals.test.ts and career.test.ts use vector-saloon/arc-sport and seven fixed invitations; application/bracket.test.ts assumes eligible vehicles exist and checks class/fuel restrictions.
- presentation/art/manifest.test.ts asserts distinct procedural profiles/asset IDs for every vehicle. Preserve geometric validation and add per-model tests before multiple same-category vehicles release.
- e2e/vehicle.desktop.spec.ts selects prototype IDs; e2e/competition.desktop.spec.ts explicitly expects eleven dealer cars and exercises career/cup settlement. Keep equivalent test-only fixture scenarios; add separate production-zero-content scenarios.
- e2e wallet/profile, burnout, staging, race, HUD, visual and mobile suites must remain covered. Use fixture injection rather than silently bypassing production availability in real gameplay.

Verification commands defined in package.json: npm run lint; npm run typecheck; npm test; npm run build; npm run test:e2e; npm run test:visual. Run in Node version defined by .nvmrc with npm ci. No test results are claimed for this audit. Do not trigger extra workflows solely to mask this limitation.

## Recommended sequence and acceptance gates

| Milestone | Status | Acceptance gate |
| --- | --- | --- |
| VC01 | Static audit complete; executable baseline blocked | Review inventory, dependency map, risks and verify baseline when a runnable checkout is available. |
| VC02 | Pending | Zero prototype purchase/selection in production; maintain startup and save resolvability, isolate fixtures. Any minimal guards required for an atomic safe change must land with removal. |
| VC03 | Pending | Data-driven category and vehicle package; independent component registry; stable IDs and per-model art. |
| VC04 | Pending | Explicit lifecycle and centralized purchase/AI/event availability policies. |
| VC05 | Pending | Zero released vehicles, empty filtered results and legacy-only garage do not crash; actions disabled with clear text, no scroll. |
| VC06 | Pending | Round-trip current, backup and imported legacy saves; unchanged balances, ownership, history and tuning; migration idempotency. |
| VC07 | Pending | Release-aware AI/career/cups/challenges, no-opponent handling, no lost event rewards or duplicate payouts. |
| VC08 | Pending | Full baseline and post-change unit/build/E2E/visual suite; test-only and production catalog isolation; zero/one/multiple release scenarios. |

## Decisions and unresolved policy

- Keep shared physics, economy, fitment, audio and rendering; no new vehicle physics engine.
- Proposed existing prototype ownership policy: preserve legacy records and definitions, exclude them from new purchases and normal AI; whether existing owners can drive them in a separate legacy mode is a product decision for VC05/06. Do not remove or refund automatically.
- New users may create profiles but cannot race until a release is available. No fake starter vehicle.
- Preserve saved bracket/blueprint entitlements; specific legacy event resume/cancel policy requires explicit handling before release.
- The proposed Kairo model is a future content PR; no production vehicle has been promoted here.
- Static audit does not establish current runtime correctness, actual save distribution, physical device behavior or asset/design rights. Baseline execution remains outstanding.

VC01 changes documentation only. No implementation of VC02, no merge, no deployment.


## VC02 implementation (verification pending)

- Added fail-closed production availability allowlist (zero released vehicles) separate from the existing legacy resolver and test-only fixture availability. No chassis or player data deleted.
- Gated Home, direct Garage/Tuning/Events, Dealership/Parts/Inventory and Race/Bench routes before mounting car-dependent components. Empty state retains profile and settings navigation; previously owned vehicles are retained in saves and counted, not playable.
- Protected acquisition, new ownership mutation, new purchase transactions, runtime selection/start/burnout/staging/tree and opponent creation. Existing transaction retries remain read-only and legacy save parsing uses the historical resolver. AI pool, career entry and new cup generation reject unavailable content; previous bracket parsing is unchanged.
- Explicit fixture build uses PIXELDRAG_FIXTURE_BUILD=1 and .next-fixtures; default .next remains release-only. Unit tests retain fixtures under Vitest. Existing browser/visual suites use isolated fixture server and no production query-string switch. New production browser suite tests direct routes and local profile persistence.
- Minimal empty UI is intentionally an interim gate. VC03/04 will replace the allowlist with validated packages/status metadata; VC05 will model nullable selected vehicle and full empty/legacy garage and shop views. The old parked physics seed remains internal, never starts under zero release availability. VC06/07 still own legacy event cancellation/resumption, entitlement policy, full new-vehicle matchmaking and migration review.
- Existing categories, engine/transmission definitions, procedural art, physics and saves are retained. No Kairo D300 created or released. No merge/deploy.

Verification: source changes and tests authored, but local Git DNS/dependency availability still blocks executing repository checks here. Do not mark VC02 verified before lint, typecheck, unit, production build and both browser suites pass.


## VC03 — Category & content package architecture (verification pending)

- Stable category IDs are centralized in categories.ts; all eleven legacy IDs remain unchanged. Diesel Pickup is the display label of diesel-truck, not a new persisted category.
- Added a versioned per-model VehicleContentPackage and explicit content registration folders. Packages have chassis, identity, per-model price, unique asset ID/path, specification evidence, optional audio ID and compatible configurations. Shared engine/transmission additions are registered once and validated by the existing registry.
- New package IDs cannot overwrite legacy definitions; duplicate asset IDs, invalid metadata, missing components and mechanically invalid stock/build configurations fail validation. Registry returns immutable package metadata and category views.
- Availability now offers empty-category counts and per-category queries. Fixture mode uses only the original legacy chassis list. Garage component selection uses shared registry listEngines/listTransmissions, and model-specific prices/visual cache IDs are available without modifying physics.
- No vehicle package is registered; no real art, engine, or Kairo D300 definition authored. Production remains zero. Asset paths are metadata only, not proof of artwork existence or release eligibility; VC04 owns release lifecycle and evidence gates, individual vehicle milestones own actual assets, tuning and benchmarks.
- Added tests for two independent synthetic models sharing powertrain components, duplicate IDs/assets, invalid metadata and fitment, and empty categories. Synthetic models exist only in test code.

CI policy from VC03: user requested no GitHub Actions because the included minutes are exhausted. Use [skip ci] on milestone commits, do not dispatch workflows. Do not delete CI configuration. Local git clone remains blocked by DNS; no full repository tests have been run in this environment. Do not mark VC03 verified until executable checks are available.


## VC04 — Vehicle release lifecycle & validation (implementation; verification pending)

- Added source-controlled lifecycle history and explicit allowed transitions. PLANNED/IN_DEVELOPMENT may precede a package; CALIBRATION and later require a validated package. QA may return to calibration or development; retirement is terminal and retains definition/save resolution.
- Kairo D300 now has only a PLANNED lifecycle record, with no chassis or actual vehicle assets. Eleven prototype IDs remain outside lifecycle promotion. Only RELEASED model IDs derive the production availability set; existing purchase, runtime and AI/event guards consume it.
- Release metadata requires a reviewed approval, complete nine-gate report references, unique matching paths, hashes and audio profile. Local build validation verifies the package/component snapshot and actual manifest, asset and report bytes. These checks do not prove legal rights or independently execute human QA; actual renderer, audio, benchmarks and gameplay evidence must be supplied by individual vehicle work.
- No released vehicles. No save changes, no new production vehicle, no changes to shared physics. VC05/06/07 still own full empty/legacy UX, migrations and event/AI policies.
- CI paused as requested: [skip ci], no workflow dispatch. Executable repository checks remain pending unless explicitly recorded as run.


## VC05 — Garage, dealership & empty catalog (implementation; verification pending)

- Runtime selection is nullable; no legacy chassis is resolved to initialize an empty production game. Empty telemetry uses an inert zero-RPM/neutral record, not a powertrain definition, and no calibrated setup exists. Driving commands require an eligible owned vehicle in production; isolated test builds keep their historical loan-car behavior.
- Profile restoration, reset, garage updates and wallet projections select an eligible owned model or remain empty. Legacy records are retained without silently activating or substituting a vehicle in saved ownership. The transient selection can fall back to another eligible owned vehicle without rewriting the saved active ID.
- Main menu, garage, shop and racing routes no longer depend solely on a nonempty catalog. Dealership browsing can preview a released model without selecting it for driving. Empty filtered results have a recovery action and no purchase controls; garage selection excludes unavailable owned models.
- Empty garage displays saved legacy models as a paged read-only archive, while the empty shop reports the retained inventory count. Profile/settings navigation remains available. Detailed mixed garage legacy management and event recovery remain follow-up work; no automatic refunds or cancellation.
- Audio and drawing avoid resolving an absent chassis; old mechanical telemetry remains structurally compatible for existing fixtures. Added runtime and browser tests for empty/legacy state, unowned released model, ownership change, profile restoration and navigation. Existing fixture assertions remain; nullable type references updated.
- No new vehicle released, no data migration, no shared simulation changes. GitHub Actions paused per user request; no workflow dispatch. Local git DNS remains unavailable; executable verification remains pending.


## VC06 — LocalStorage & legacy vehicle migration (implementation; verification pending)

- The existing v0/v1 → v2 save parser and LocalStorage repository v1 remain compatible. The versioned vehicle save policy is a non-destructive derived projection, not a new persisted schema. No mass rewrite, marker reset, ID remap, balance change or synthetic replacement is needed for catalog-only changes.
- Current, backup and imported saves retain the historical resolver. The migration adapter runs during old IndexedDB cutover and named profile parsing; its result includes playable/archived ownership, archived builds/presets, the saved active ID and blocked bracket eligibility. Historical race IDs remain historical; missing mechanical definitions fail closed and original raw recovery sources stay available.
- Normal repository saves, settlements, transaction changes and runtime garage edits protect existing archived vehicle records and linked builds/presets from removal or mutation, and reject new unavailable ownership. Explicit JSON import can recover unavailable vehicles; same-identity restore cannot remove or overwrite an existing archive or roll back its wallet. New identity import retains original source timestamp. Existing optimistic revisions, locks, atomic single-key commit, backups and source-retaining migration marker remain in place.
- Retained bracket field is evaluated without altering the bracket, owner, entry fee or result. VC07 owns event resolution, not migration. No automatic refund, payout, cancellation or credit adjustment.
- Local storage is user-controlled, not a trusted server ledger. The policy prevents accidental app-path changes, not direct manual edits or maliciously fabricated imports. Unknown/unresolvable mechanical content is not silently discarded; recovery/export is required.
- Added tests covering v0/v1/v2, current and backup round trips, explicit import, archive protection, transaction retry and LocalStorage persistence. No workflow dispatch; [skip ci] per user request. Local clone still fails DNS. Executable verification is pending.


## VC07 — AI, career & tournament integration (implementation; verification pending)

- Production difficulty selection uses released IDs instead of fixed prototype lists. Historical ID pools remain fixture-only to preserve earlier calibration tests. Propagate availability through difficulty, archetype, opponent generation and match hosting; explicit incompatible constraints fail closed.
- Quick race and career can compose ephemeral, deterministic AI configurations from stock/declared compatible builds and budget-limited compatible parts, with real shared fitted/calibrate/stepVehicle behavior. The same prepared setup is used during launch and driving; no player inventory/wallet changes or hidden speed multiplier. Stock fixed matches and cups retain existing stock mechanics and skill differences so cup qualification remains valid. No actual Kairo benchmark is available.
- Keep seven existing rival IDs, names, seed, distance and reward; resolve production chassis from current released models with preferred mechanical role and deterministic fallback. Role preferences are not hard restrictions; one released model can serve all seven rivals. Explicit race restrictions (archetype/class/cup) remain strict. No production prototype IDs are selected by default.
- Collection only counts released ownership and target; legacy Arc blueprint and claim flags remain readable, unavailable rewards cannot be granted and new legacy entitlements are not issued while unavailable. Daily/monthly bonuses remain; future model-specific blueprint design is separate content.
- Cups use released stock eligible pool; a single model can fill seven independently seeded opponent slots. Empty pools fail before the entry transaction commits. All seven saved entrants are checked for availability, not only finalists. Runtime and settlement reject blocked events. Existing unavailable bracket remains saved until explicit archive confirmation; closure records completed rounds in existing cup history without refund, prize or new race win. No automatic event cancellation.
- UI uses dynamic rival model, handles unavailable reward/entry, and blocks competitive start on missing opponent. Added zero/one/two-model, real upgrade, deterministic selection, career progression, duplicate reward, cup and archive tests. Production still has zero released vehicles; test scenarios use injected resolver fixtures only.
- No CI dispatch; commit uses [skip ci] per user. Local checkout/build/test execution remains pending. No merge/deploy.

- Added production browser regression for declined/confirmed unavailable cup closure, unchanged balance and ownership, retained blueprint and original IndexedDB source. Live opponent match metadata exposes installed upgrade count without persisting AI builds.


## VC08 — Regression matrix and local verification (partial verification; merge blocked)

Source baseline: VC07 c411fc126edbef44656aeab1e1d0e25decf1d86b. The complete tree was retrieved (449 entries including directories, 104 test/spec files). Local git ls-remote failed with "Could not resolve host: github.com"; the working environment has Node 22.16.0 and TypeScript 5.8.3 but lacks the checked-out project and installed locked dependencies. No Vercel sandbox or GitHub Actions was started.

Actual executed check: 18/18 standalone Node test cases passed, zero failures, zero skips, on Linux with four exact source blobs copied from the pinned GitHub commit. Git hash-object matched all four files: categories.ts 5f65059c084f815cc31398e15c16c06e736a65b3; contentPackage.ts cf81e01fc82400c293ef7b30b940296ce14d0e61; lifecycle.ts 30cc630cdea392143094671917c8612a200a6e2f; releaseFiles.node.ts 89218c60f519f99461bbc594c05cc51bc9a92f8f. The reproducible smoke script was also run against those copied modules (18 passed); its Git blob is b0e5fd8560a30b04df6fd8b2b64f6991af732d1c. These are actual module tests using synthetic metadata/evidence bytes, not a full TypeScript check, mechanical simulation, released vehicle certification or a full project checkout.

| Verification | Observed status |
| --- | --- |
| Category registry smoke | 2 passed |
| Content package smoke | 5 passed |
| Lifecycle smoke | 5 passed |
| Evidence and filesystem smoke | 6 passed |
| Lint / project typecheck | Not run |
| Full Vitest incl. physics, profile, runtime, AI, cups | Not run |
| Production Next.js build + actual release gate | Not run |
| Production E2E / responsive viewport tests | Not run |
| Isolated fixture gameplay E2E / visual snapshots | Not run |
| Physical device testing | Not run |

Regression changes: correct the Playwright saved progression type and career test mutable/readonly assignment; isolate explicit empty catalog tests from future real releases; keep historical fixture pool and silhouettes scoped to legacy content; test actual independent package IDs with zero/one/two released entries, all lifecycle stages and retirement in a local registry; add persisted unavailable-cup closure and no-repeat coverage; add seven representative viewport checks for reachable navigation without page scrolling. Synthetic approvals and vehicles are test-only; no production content added.

Local verification from a complete checkout on Node 22.x:

    npm ci
    npx playwright install chromium webkit
    npm run test:catalog:smoke
    npm run test:catalog:full

The full runner uses local processes only, clears inherited fixture/remote test URL settings, runs smoke/lint/typecheck/unit/release validator/production build, then production E2E and independently built fixture E2E and visual regression. A nonzero or blocked check means NOT verified. Run the production zero-car E2E contract before adding the first real vehicle; its expectations must be updated when a released model actually exists. The runtime tests currently use injected legacy mechanical models to simulate available ownership, not actual Kairo behavior. No snapshot baselines are automatically updated. Do not merge/deploy this PR or start the individual vehicle release until outstanding executable checks pass. CI remains paused per the user.

Added an atomic failed-cup-entry repository regression: no fee, revision or saved profile mutation when eligibility rejects the entry. Test authored; execution pending.
