# Implementation history

Base `main` at `b59b7cdd5fbf5b0ef4f0f94a90a344371e6b6284`. The index covers the integration fixes and all ten milestones. The subsequent review commit adds this index, links it from the README and explicitly enables the final preview for this branch in vercel.json.

| Commit | Change | Files |
|---|---|---:|
| [`fd44f65`](https://github.com/KZnowhere/PixelDrag/commit/fd44f655579e8ef94256c797660cdd20f1c86c77) | fix(vehicles): reconcile PVR08 ownership, legacy claims and release-only test setups | 81 |
| [`17d6f83`](https://github.com/KZnowhere/PixelDrag/commit/17d6f8398714f8fb11ebd2a5320fd1631c3015ae) | feat(graphics): GR01 graphics architecture audit | 7 |
| [`b3ac924`](https://github.com/KZnowhere/PixelDrag/commit/b3ac924a7606818737b883686a9cc7398d1bf652) | feat(graphics): GR02 HD rendering engine | 12 |
| [`5260d97`](https://github.com/KZnowhere/PixelDrag/commit/5260d97c86d9d3efd1f6a016ad438dbbac236fd5) | feat(graphics): GR03 modular vehicle rendering | 5 |
| [`8acf155`](https://github.com/KZnowhere/PixelDrag/commit/8acf155c95e853c2b0293496666af449255d6386) | feat(graphics): GR04 HD vehicle remaster | 2 |
| [`0dba87b`](https://github.com/KZnowhere/PixelDrag/commit/0dba87b50079edaff2aafc5d08501169d5a02cb6) | fix(vehicles): display fitted burnout hardware and validate released wallet IDs | 4 |
| [`1effd79`](https://github.com/KZnowhere/PixelDrag/commit/1effd798a94524876e8039ad8cd49996ad7c0889) | feat(graphics): GR05 cosmetic parts remaster | 16 |
| [`a1b63ba`](https://github.com/KZnowhere/PixelDrag/commit/a1b63ba7f6f42fa2ddfa6c4260e3e928251b195e) | feat(graphics): GR06 materials lighting and shadows | 11 |
| [`f4255c8`](https://github.com/KZnowhere/PixelDrag/commit/f4255c8ba03200324ff6bcb285686b9f69fffc89) | feat(graphics): GR07 garage and dealership graphics | 15 |
| [`b59b6e3`](https://github.com/KZnowhere/PixelDrag/commit/b59b6e36d79a5afa07ab4c4d138dd7f9ed8d054f) | feat(graphics): GR08 racing environment and VFX | 6 |
| [`736143f`](https://github.com/KZnowhere/PixelDrag/commit/736143f38ec983df9e6736f1d017ce207ab013b1) | feat(graphics): GR09 responsive rendering and optimization | 8 |
| [`4ef8414`](https://github.com/KZnowhere/PixelDrag/commit/4ef841492cdc8e60381296cc243a36094d522aeb) | test(graphics): GR10 full migration and regression verification | 125 |

A indicates a new file, M a change and D a deletion. A file touched in several milestones appears in each affected commit.

254 files changed, 3573 insertions(+), 506 deletions(-).

### fd44f65 · reconcile PVR08 ownership, legacy claims and release-only test setups

`fd44f655579e8ef94256c797660cdd20f1c86c77`

```text
A	docs/pvr08-integration.md
M	e2e/burnout-drive.desktop.spec.ts
M	e2e/burnout.desktop.spec.ts
M	e2e/catalog-release.spec.ts
M	e2e/cockpit.desktop.spec.ts
M	e2e/cockpit.mobile.spec.ts
M	e2e/competition.desktop.spec.ts
M	e2e/foundation.desktop.spec.ts
M	e2e/foundation.mobile.spec.ts
M	e2e/helpers.ts
M	e2e/overhaul.visual.spec.ts
M	e2e/post-race-recovery.desktop.spec.ts
M	e2e/race-ai.desktop.spec.ts
M	e2e/race-full.desktop.spec.ts
M	e2e/race-handoff.desktop.spec.ts
M	e2e/race-results.desktop.spec.ts
M	e2e/racing-hud.desktop.spec.ts
M	e2e/racing-hud.mobile.spec.ts
M	e2e/staging.desktop.spec.ts
M	e2e/tree.desktop.spec.ts
M	e2e/vehicle.desktop.spec.ts
M	e2e/wallet.desktop.spec.ts
M	src/game/application/ai/archetypes.test.ts
M	src/game/application/ai/calibration.test.ts
M	src/game/application/ai/difficulty.test.ts
M	src/game/application/ai/field.test.ts
M	src/game/application/ai/launchSession.test.ts
M	src/game/application/ai/match.test.ts
M	src/game/application/ai/opponent.test.ts
M	src/game/application/ai/participant.test.ts
M	src/game/application/ai/shifting.test.ts
M	src/game/application/assist.test.ts
M	src/game/application/bracket.test.ts
M	src/game/application/bracket.ts
M	src/game/application/burnout.test.ts
M	src/game/application/clockPolicy.test.ts
M	src/game/application/input/input.test.ts
M	src/game/application/navigation.test.ts
M	src/game/application/nitrous.test.ts
A	src/game/application/ownedRuntime.testSupport.ts
M	src/game/application/powertrain.test.ts
M	src/game/application/profiles/cosmeticCompatibility.test.ts
M	src/game/application/profiles/raceClaim.test.ts
M	src/game/application/profiles/repository.ts
M	src/game/application/profiles/session.test.ts
M	src/game/application/profiles/transactions.test.ts
M	src/game/application/profiles/vehicleMigration.test.ts
M	src/game/application/runtime.test.ts
M	src/game/application/staging.test.ts
M	src/game/application/track.test.ts
M	src/game/application/tree.test.ts
M	src/game/domain/advanced.test.ts
M	src/game/domain/burnout/drivePolicy.test.ts
M	src/game/domain/burnout/raceHandoff.test.ts
M	src/game/domain/burnout/staging.test.ts
M	src/game/domain/career.test.ts
M	src/game/domain/career.ts
M	src/game/domain/components.test.ts
M	src/game/domain/economy/settlement.test.ts
M	src/game/domain/economy/settlement.ts
M	src/game/domain/parts/equipment.test.ts
M	src/game/domain/parts/wheels.test.ts
M	src/game/domain/performance.test.ts
M	src/game/domain/physics/vehicle.test.ts
M	src/game/domain/powertrain/drivetrain.test.ts
M	src/game/domain/progression.test.ts
M	src/game/domain/racing/advice.test.ts
M	src/game/domain/racing/quarterMile.test.ts
M	src/game/domain/racing/session.test.ts
M	src/game/domain/racing/telemetry.test.ts
M	src/game/domain/racing/timing.test.ts
M	src/game/domain/racing/tracks.test.ts
M	src/game/domain/retiredSave.test.ts
M	src/game/domain/vehicles/availability.test.ts
M	src/game/domain/vehicles/kairo.test.ts
M	src/game/domain/vehicles/kairoBuilds.test.ts
M	src/game/domain/workshop.test.ts
M	src/game/presentation/art/course.test.ts
M	src/game/presentation/art/visualLayout.test.ts
M	src/game/presentation/racing/hudModel.test.ts
M	src/game/presentation/vehicles/CatalogUnavailable.tsx
```

### 17d6f83 · GR01 graphics architecture audit

`17d6f8398714f8fb11ebd2a5320fd1631c3015ae`

```text
A	docs/graphics-v2/README.md
A	docs/graphics-v2/baseline.json
A	docs/graphics-v2/milestones.md
A	docs/graphics-v2/preservation.json
A	scripts/graphics-preservation.mjs
A	scripts/graphics-qa.mjs
A	src/game/presentation/art/inventory.test.ts
```

### b3ac924 · GR02 HD rendering engine

`b3ac924a7606818737b883686a9cc7398d1bf652`

```text
A	docs/graphics-v2/grid.png
M	docs/graphics-v2/milestones.md
A	scripts/graphics-grid.mjs
M	scripts/wheel-browser.mjs
M	src/app/globals.css
A	src/app/icon.svg
M	src/game/presentation/GameHost.tsx
M	src/game/presentation/art/pixels.ts
M	src/game/presentation/art/visualLayout.test.ts
M	src/game/presentation/art/visualLayout.ts
M	src/game/presentation/phaser/StripScene.ts
M	src/game/presentation/phaser/createGame.ts
```

### 5260d97 · GR03 modular vehicle rendering

`5260d97c86d9d3efd1f6a016ad438dbbac236fd5`

```text
M	docs/graphics-v2/milestones.md
A	scripts/graphics-art.mjs
M	src/game/presentation/art/car.ts
M	src/game/presentation/art/d300.ts
M	src/game/presentation/art/motion.ts
```

### 8acf155 · GR04 HD vehicle remaster

`8acf155c95e853c2b0293496666af449255d6386`

```text
M	docs/graphics-v2/milestones.md
M	src/game/presentation/art/d300.ts
```

### 0dba87b · display fitted burnout hardware and validate released wallet IDs

`0dba87b50079edaff2aafc5d08501169d5a02cb6`

```text
M	e2e/race-ai.desktop.spec.ts
M	e2e/race-full.desktop.spec.ts
M	e2e/wallet.desktop.spec.ts
M	src/game/presentation/burnout/BurnoutPanel.tsx
```

### 1effd79 · GR05 cosmetic parts remaster

`1effd798a94524876e8039ad8cd49996ad7c0889`

```text
M	docs/graphics-v2/milestones.md
M	package.json
A	public/assets/hd/wheel_01.png
A	public/assets/hd/wheel_02.png
A	public/assets/hd/wheel_03.png
A	public/assets/hd/wheel_04.png
A	public/assets/hd/wheel_05.png
A	public/assets/hd/wheel_06.png
A	scripts/export-graphics.mjs
A	scripts/graphics-frames.mjs
M	src/app/globals.css
M	src/game/presentation/art/car.ts
M	src/game/presentation/art/d300.ts
M	src/game/presentation/art/motion.ts
A	src/game/presentation/art/wheelHD.ts
M	src/game/presentation/vehicles/WheelShop.tsx
```

### a1b63ba · GR06 materials lighting and shadows

`a1b63ba7f6f42fa2ddfa6c4260e3e928251b195e`

```text
A	docs/graphics-v2/lights.png
M	docs/graphics-v2/milestones.md
A	docs/graphics-v2/truck.png
A	docs/graphics-v2/variants.png
M	scripts/graphics-art.mjs
M	src/game/presentation/art/Car.tsx
M	src/game/presentation/art/car.ts
A	src/game/presentation/art/materials.ts
M	src/game/presentation/art/motion.ts
M	src/game/presentation/phaser/StripScene.ts
M	src/game/presentation/vehicles/Bay.tsx
```

### f4255c8 · GR07 garage and dealership graphics

`f4255c8ba03200324ff6bcb285686b9f69fffc89`

```text
M	docs/graphics-v2/milestones.md
M	e2e/kairo.catalog.spec.ts
M	package-lock.json
M	package.json
A	public/assets/hd/dealership.png
A	public/assets/hd/garage-compact.png
A	public/assets/hd/garage.png
M	scripts/export-graphics.mjs
M	src/app/globals.css
A	src/game/presentation/art/graphics.test.ts
M	src/game/presentation/art/waterfront.ts
M	src/game/presentation/art/workshop.ts
M	src/game/presentation/settings/i18n.ts
M	src/game/presentation/vehicles/Bay.tsx
M	src/game/presentation/vehicles/Garage.tsx
```

### b59b6e3 · GR08 racing environment and VFX

`b59b6e36d79a5afa07ab4c4d138dd7f9ed8d054f`

```text
M	docs/graphics-v2/milestones.md
A	docs/graphics-v2/strips.png
A	scripts/graphics-strips.mjs
M	src/game/presentation/art/course.ts
M	src/game/presentation/art/motion.ts
A	src/game/presentation/art/trackDetails.ts
```

### 736143f · GR09 responsive rendering and optimization

`736143f38ec983df9e6736f1d017ce207ab013b1`

```text
A	docs/graphics-v2/after.json
M	docs/graphics-v2/milestones.md
M	src/game/presentation/art/Car.tsx
M	src/game/presentation/art/Scenery.tsx
M	src/game/presentation/art/motion.ts
M	src/game/presentation/art/visualLayout.test.ts
M	src/game/presentation/art/visualLayout.ts
M	src/game/presentation/phaser/StripScene.ts
```

### 4ef8414 · GR10 full migration and regression verification

`4ef841492cdc8e60381296cc243a36094d522aeb`

```text
M	docs/graphics-v2/README.md
A	docs/graphics-v2/bays.webp
A	docs/graphics-v2/integrated.json
M	docs/graphics-v2/milestones.md
A	docs/graphics-v2/portrait.webp
A	docs/graphics-v2/profiles-before-fix.json
A	docs/graphics-v2/profiles.json
A	docs/graphics-v2/racing.webp
A	docs/graphics-v2/vehicle.webp
A	docs/graphics-v2/verification.md
A	e2e/art-baselines/released-d300-desktop-build.png
A	e2e/art-baselines/released-d300-desktop-burnout.png
A	e2e/art-baselines/released-d300-desktop-career.png
A	e2e/art-baselines/released-d300-desktop-customize.png
A	e2e/art-baselines/released-d300-desktop-dealer.png
A	e2e/art-baselines/released-d300-desktop-dyno.png
A	e2e/art-baselines/released-d300-desktop-events.png
A	e2e/art-baselines/released-d300-desktop-garage.png
A	e2e/art-baselines/released-d300-desktop-goals.png
A	e2e/art-baselines/released-d300-desktop-hud.png
A	e2e/art-baselines/released-d300-desktop-inventory.png
A	e2e/art-baselines/released-d300-desktop-menu.png
A	e2e/art-baselines/released-d300-desktop-opponent.png
A	e2e/art-baselines/released-d300-desktop-owned.png
A	e2e/art-baselines/released-d300-desktop-parts.png
A	e2e/art-baselines/released-d300-desktop-profiles.png
A	e2e/art-baselines/released-d300-desktop-results.png
A	e2e/art-baselines/released-d300-desktop-review.png
A	e2e/art-baselines/released-d300-desktop-rivals.png
A	e2e/art-baselines/released-d300-desktop-selection.png
A	e2e/art-baselines/released-d300-desktop-settings.png
A	e2e/art-baselines/released-d300-desktop-splits.png
A	e2e/art-baselines/released-d300-desktop-staging.png
A	e2e/art-baselines/released-d300-desktop-sweep.png
A	e2e/art-baselines/released-d300-desktop-telemetry.png
A	e2e/art-baselines/released-d300-desktop-tuning.png
A	e2e/art-baselines/released-d300-landscape-build.png
A	e2e/art-baselines/released-d300-landscape-burnout.png
A	e2e/art-baselines/released-d300-landscape-career.png
A	e2e/art-baselines/released-d300-landscape-customize.png
A	e2e/art-baselines/released-d300-landscape-dealer.png
A	e2e/art-baselines/released-d300-landscape-dyno.png
A	e2e/art-baselines/released-d300-landscape-events.png
A	e2e/art-baselines/released-d300-landscape-garage.png
A	e2e/art-baselines/released-d300-landscape-goals.png
A	e2e/art-baselines/released-d300-landscape-hud.png
A	e2e/art-baselines/released-d300-landscape-inventory.png
A	e2e/art-baselines/released-d300-landscape-menu.png
A	e2e/art-baselines/released-d300-landscape-opponent.png
A	e2e/art-baselines/released-d300-landscape-owned.png
A	e2e/art-baselines/released-d300-landscape-parts.png
A	e2e/art-baselines/released-d300-landscape-profiles.png
A	e2e/art-baselines/released-d300-landscape-results.png
A	e2e/art-baselines/released-d300-landscape-review.png
A	e2e/art-baselines/released-d300-landscape-rivals.png
A	e2e/art-baselines/released-d300-landscape-selection.png
A	e2e/art-baselines/released-d300-landscape-settings.png
A	e2e/art-baselines/released-d300-landscape-splits.png
A	e2e/art-baselines/released-d300-landscape-staging.png
A	e2e/art-baselines/released-d300-landscape-sweep.png
A	e2e/art-baselines/released-d300-landscape-telemetry.png
A	e2e/art-baselines/released-d300-landscape-tuning.png
A	e2e/art-baselines/released-d300-phone-build.png
A	e2e/art-baselines/released-d300-phone-burnout.png
A	e2e/art-baselines/released-d300-phone-career.png
A	e2e/art-baselines/released-d300-phone-customize.png
A	e2e/art-baselines/released-d300-phone-dealer.png
A	e2e/art-baselines/released-d300-phone-dyno.png
A	e2e/art-baselines/released-d300-phone-events.png
A	e2e/art-baselines/released-d300-phone-garage.png
A	e2e/art-baselines/released-d300-phone-goals.png
A	e2e/art-baselines/released-d300-phone-hud.png
A	e2e/art-baselines/released-d300-phone-inventory.png
A	e2e/art-baselines/released-d300-phone-menu.png
A	e2e/art-baselines/released-d300-phone-opponent.png
A	e2e/art-baselines/released-d300-phone-owned.png
A	e2e/art-baselines/released-d300-phone-parts.png
A	e2e/art-baselines/released-d300-phone-profiles.png
A	e2e/art-baselines/released-d300-phone-results.png
A	e2e/art-baselines/released-d300-phone-review.png
A	e2e/art-baselines/released-d300-phone-rivals.png
A	e2e/art-baselines/released-d300-phone-selection.png
A	e2e/art-baselines/released-d300-phone-settings.png
A	e2e/art-baselines/released-d300-phone-splits.png
A	e2e/art-baselines/released-d300-phone-staging.png
A	e2e/art-baselines/released-d300-phone-sweep.png
A	e2e/art-baselines/released-d300-phone-telemetry.png
A	e2e/art-baselines/released-d300-phone-tuning.png
A	e2e/art-baselines/released-d300-tablet-build.png
A	e2e/art-baselines/released-d300-tablet-burnout.png
A	e2e/art-baselines/released-d300-tablet-career.png
A	e2e/art-baselines/released-d300-tablet-customize.png
A	e2e/art-baselines/released-d300-tablet-dealer.png
A	e2e/art-baselines/released-d300-tablet-dyno.png
A	e2e/art-baselines/released-d300-tablet-events.png
A	e2e/art-baselines/released-d300-tablet-garage.png
A	e2e/art-baselines/released-d300-tablet-goals.png
A	e2e/art-baselines/released-d300-tablet-hud.png
A	e2e/art-baselines/released-d300-tablet-inventory.png
A	e2e/art-baselines/released-d300-tablet-menu.png
A	e2e/art-baselines/released-d300-tablet-opponent.png
A	e2e/art-baselines/released-d300-tablet-owned.png
A	e2e/art-baselines/released-d300-tablet-parts.png
A	e2e/art-baselines/released-d300-tablet-profiles.png
A	e2e/art-baselines/released-d300-tablet-results.png
A	e2e/art-baselines/released-d300-tablet-review.png
A	e2e/art-baselines/released-d300-tablet-rivals.png
A	e2e/art-baselines/released-d300-tablet-selection.png
A	e2e/art-baselines/released-d300-tablet-settings.png
A	e2e/art-baselines/released-d300-tablet-splits.png
A	e2e/art-baselines/released-d300-tablet-staging.png
A	e2e/art-baselines/released-d300-tablet-sweep.png
A	e2e/art-baselines/released-d300-tablet-telemetry.png
A	e2e/art-baselines/released-d300-tablet-tuning.png
M	e2e/competition.desktop.spec.ts
M	e2e/overhaul.visual.spec.ts
M	e2e/wheels.catalog.spec.ts
M	next.config.mjs
A	scripts/graphics-comparison.mjs
A	scripts/graphics-delivery.mjs
A	scripts/graphics-profile.mjs
M	scripts/wheel-views.mjs
M	src/game/application/profiles/raceClaim.test.ts
M	src/game/domain/retiredSave.test.ts
M	src/game/presentation/phaser/StripScene.ts
```
