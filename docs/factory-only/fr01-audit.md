# FR01 — Factory & Preset Dependency Audit

Base: `e9fd90557494d9198b56eeb20e0f848ef8639e83` (main, merged Graphics V2 PR #17). Audit only: no gameplay, schema, catalog, graphics or price changes. See [machine-readable baseline](fr01-baseline.json).

## Findings

The dealership already acquires a single factory D300 through `store.acquire` → `registryForVehicle(vehicleId).stockConfiguration`. The four Garage reference builds are not four vehicle definitions. Retire the three non-factory recipes and bundled application mechanism, not the released vehicle or individual hardware.

| Recipe | Installed IDs | Height | Transmission |
| --- | ---: | ---: | --- |
| Factory Stock | 0 | 0 mm | KD6 |
| Street Diesel | 9 | -28 mm | KD6 |
| Drag Street | 15 | -35 mm | KD6 |
| Pro Diesel Drag | 24 | -40 mm | KD4 |

All recipes use RWD and KD30. Factory source: D300 package, component definitions and stockConfiguration. Factory purchase 12,500 credits; 1,790 kg chassis, 3.125 m wheelbase, 190 mm clearance, 215/70 R15 street tires at 205 kPa, 73,500 N/m spring rate and 5,200 Ns/m damping. Historical docs report 188 hp / 190 PS, 450 Nm; not remeasured in FR01. Preserve the actual factory visuals (including existing defaults) rather than infer factory appearance from a screenshot.

## Dependency and action matrix

| Source at base | Observed behavior | Follow-up |
| --- | --- | --- |
| src/game/domain/vehicles/kairoBuilds.ts:16–68 | Four recipes; planKairoBuild replaces engine/transmission/layout, installed IDs, tune/style, buys shortages and quotes fitting | FR02 retain canonical stock acquisition, FR03 retire bundled planner and recipes after consumers are addressed |
| src/game/presentation/vehicles/ReferenceBuilds.tsx:17–74 | Recipe picker, preview, review, zero-cost update or paid service re-quote | FR03/04 remove full-build UI and execution; no replacement bundle |
| src/game/presentation/vehicles/Garage.tsx:5–6,35,54,65–67,134–143,276 | Imports, extra tab, initial nonfactory index, plan preview and render | FR04 remove preset-only state and branch; retain Overview Factory specs, appearance, conversion and preview |
| src/game/presentation/vehicles/customizationView.ts:12–20 | Presets tab type and query mapping | FR04 map obsolete presets query to Overview; preserve build/performance and style/appearance aliases |
| src/game/application/profiles/repository.ts:11,257–299 | Canonical paid recipe exception to inventory-change guard | FR03 remove only recipe exception; reject non-part inventory changes; retain canonical purchase/sale/buy-and-fit, cup entry and other valid service rules |
| src/game/domain/store.ts:140–146; src/game/domain/vehicles/catalog.ts:79–88 | Factory acquisition independent of recipes | FR02 protect exact stock config and price |
| src/game/presentation/vehicles/Store.tsx:188,257 | Uses stock configuration for display/preview | FR04 preserve default factory showcase and individual item preview |
| src/game/content/vehicles/diesel-truck/kairo-d300-ec-2026/index.ts:14–46 | Released chassis, price, factory IDs, three compatible conversion configurations | FR02/05 retain compatibleBuilds: manual AWD, drag RWD and drag AWD are fitment evidence, not player-facing bundles |
| src/game/domain/workshop.ts; src/game/domain/vehicles/fitment.ts; src/game/domain/tuning.ts | Individual conversion, fitted parts, calibration and height | FR05 preserve; do not delete KD4, AWD, springs or other formerly bundled parts |
| src/game/domain/store.ts:121–139,250–264; src/game/domain/parts/style.ts; src/game/domain/parts/wheels.ts | Appearance, free trim, independent rims, factory appearance restoration | FR05 keep; do not conflate appearance reset with mechanical reset |
| src/game/presentation/vehicles/Tuning.tsx; src/game/domain/progression.ts:16–38,162–230 | User-created tuning presets, SavedBuild configurations, installed IDs, style and rims | FR07 preserve; these are not predefined reference builds |
| src/game/application/ai/calibration.ts:20–37; src/game/application/bracket.ts:8–56 | Stock-config AI calibration and deterministic seeded cup field | FR06 keep current behavior; do not introduce stronger AI merely because preset UI is removed |
| src/game/domain/career.ts; src/game/domain/cup.ts | Career availability, class and stock eligibility, mechanical build lock | FR06 preserve rival progression, cups (including Street Cup and Pro Drag Championship), fees and locks; names do not imply reference-build dependency |
| src/game/domain/vehicles/kairoBuilds.test.ts; src/game/domain/vehicles/kairoBenchmark.test.ts | Recipe purchase/reservation/restore and timed benchmark cases | FR03/08 replace recipe transaction expectations with direct part transactions; keep representative equivalent loadouts as test-only fixtures and historical measurements |
| src/game/presentation/vehicles/customizationView.test.ts:16; e2e/kairo.catalog.spec.ts:38,52–53,119 | Presets query and UI regression expectations | FR04/08 update tests to factory-only and manual customization; preserve coverage |
| README.md; docs/kairo-d300.md | Live instructions for presets and historical benchmark records | FR04/08 update live instructions; label historical data rather than erase it |

## Preservation and save strategy

Baseline JSON records 47 legacy part rows, six independent cosmetic wheel definitions (300 credits each), all four recipes and 17 protected-source blob IDs. The existing mechanical/cosmetic classification and free-style options must remain unchanged. Recipe source is recorded for historical tests, not for runtime selection.

OwnedVehicle stores configuration, installed IDs, tune, style, rims and ownership ID, not a recipe ID. planKairoBuild materializes these fields directly. Therefore existing recipe-derived vehicles should require no conversion/reset solely due to recipe removal. Verify with serialized legacy examples in FR07, including active cup, pending rewards, inventory reservations, paid conversion fittings, profile switching and backup/restore. Retain historical service ledger rows and user-created tuning presets; no destructive migration by default. Preserve existing stock qualification allowing inactive paid fittings.

Factory-only means factory acquisition and no predefined modified builds, not forcing existing cars to stock or deleting manually fitted hardware. Preserve factory comparison specs and appearance restore. Do not add full mechanical reset action unless specifically authorized; if retained from the old UI, require explicit confirmation and preserve owned inventory.

## Verification plan

FR02: exact factory config, price and released ID; compare protected source blobs. FR03: no production recipe planner/selector or bundled purchase path; ordinary part and service guards remain strict. FR04: no Presets tab, legacy route safely resolves, factory dealership and manual customization work. FR05: compare all 47 legacy rows, six wheel definitions, style, tuning, conversion and mechanical calculations. FR06: seeded AI/competition and cup lock regression. FR07: round-trip legacy saves without loss or reset. FR08: lint, typecheck, unit/integration, production build, Playwright and visual baselines, then enable only the branch preview.

## Limitations

Static targeted audit through GitHub connector. Local git ls-remote failed DNS (github.com); repository code search returned no results and index was previously reported unavailable. No exhaustive tree scan or runtime tests were possible. The matrix documents verified paths, not proof that no other consumers exist; FR03 must run a complete reference scan in a checkout before deleting symbols. AI archetypes.ts and field.ts guessed paths were unavailable, so further AI dependency coverage remains open. No external reference artwork required in this preset-removal phase. No tests claimed passed.

Deployment: branch-specific vercel.json hold through FR07; [skip ci] on all commits, no manual workflow or deploy. Draft PR only, no merge or production promotion. No new cosmetic parts until the separate KB phase.
