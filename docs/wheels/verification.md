# CW08 verification and release review

Scope covers the six cosmetic designs on `feat/unbranded-cosmetic-wheels` against `d77ff61`. The [CW01 audit](../cw01-cosmetic-wheels.md) describes the initial catalog-only state. The [art and integration guide](README.md) describes the complete feature and links to the comparison sheets.

## Milestones

| Stage | Local evidence |
| --- | --- |
| CW01 | Six frozen catalog IDs and 47 existing single-slot items. No prior branded proposal found in the base revision. |
| CW02 | Eight focused checks and a PNG export smoke check of the indexed raster pipeline. |
| CW03 | Three initial designs, four focused tests and 22 PNG checks including the comparison sheet. |
| CW04 | Six designs, five focused tests and 43 PNG checks. Reviewed 128, 64 and 19 px samples at default finishes. |
| CW05 | Seven focused tests including all 72 finish combinations. Paint preserves the fixed hardware colors. |
| CW06 | 37 focused checks. Verified 6,912 native axle sprites across 12 vehicle manifests, two axles, six designs and 48 phases. Eleven of those vehicles are test fixtures. |
| CW07 | TypeScript, ESLint and 101 cosmetic tests passed. Real browser purchase, split fitment, reload, inventory and reset flows exercised against the production catalog. |
| CW08 | Full-suite results below. Counts across commands overlap. |

## Local regression

Node 22.24.0 on Linux, Chromium 156 and Playwright WebKit 27.2. Emulation covers desktop Chromium, mobile Chromium and mobile WebKit. The locally installed WebKit libraries were supplied on the library path. A physical phone was not tested.

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `git diff --check` | Passed |
| `npm run test:catalog:smoke` | 18 passed |
| `npm run test:cosmetics` | 104 passed |
| `npm test -- --maxWorkers=2` | 861 passed in 110 files |
| `npm run build` | Five vehicle release checks passed and all nine static pages generated. The existing Next.js ESLint plugin warning remains. |
| `npm run export:wheels -- --check` | All 42 production PNGs and the default sheet matched the exporter byte for byte |
| `node scripts/wheel-views.mjs` | 6,912 wheel frames passed coverage, grid and motion checks |
| `npm run test:e2e:catalog` | 48 passed across three browser configurations. A subsequent 18-case targeted run passed after adding Thai label checks and fitting the four D300 workshop tabs on one line. |
| `npm run test:e2e:fixtures` | 46 passed. Three WebKit skips are Chromium-only touch injection and safe-area cases. The Chromium counterparts passed. |
| `npm run test:visual` | 7 passed including 100 gallery screenshots, 22 viewport dimensions and the 30 versus 60 fps results comparison |

## Race isolation and persistence

[Race replay test](../../src/game/domain/parts/wheelRace.test.ts) runs 42 fixed-tick trials. Each of three distances (quarter, half and one mile) uses two control configurations. One keeps factory wheels and the second keeps the existing functional `gold` hardware. Each control is compared with all six designs equipped on both axles using the larger visual size.

The D300 uses the same front sport and rear radial compounds, diesel turbo, fuel upgrade, springs, exhaust tip and tune within each group. The professional track, difficulty 4, Pro tree, seed 30008 and shift policy remain fixed. The test compares a SHA-256 digest of pedal inputs, vehicle and powertrain state at each tick from preparation through the beam. It also compares calibrated setups, ratings including grade and points, split times, finish records, and both win and loss settlements with their balances, XP, history, statistics and ledger entries. All 36 comparisons were equal within their respective control groups. The two functional configurations are allowed to perform differently.

Repository tests covered invalid references, changed prices, insufficient funds, duplicate requests, profile separation, migration, two cars sharing one unlock, split axle edits, cup locks, existing hardware, legacy trim and per-axle resets. The production-catalog browser flow buys two designs, persists a split fitment and clears the overrides without losing the purchases. A separate pass warms the rear tires, stages, launches, resizes during the run and checks for a live runoff summary, braking, the final slip and unchanged saved wheels. The [captured solo result](runoff.png) shows the same 17.277 s ET and 130.5 km/h trap on the runoff displays and final slip.

## Visual baseline audit

The existing gallery still expected a lowercase category and a result heading that was replaced by the finish metrics. The checks now use the displayed category and compare all four finish metrics. The legacy cup check expects the existing version 2 lock migration, while still comparing every other field. Career and cup tests use the existing Claim reward action.

For the image comparison, an isolated fixture build of `d77ff61` and a wheel-branch build each produced 100 captures with the same Chromium, clock controls, viewports and inputs. With the existing Playwright threshold of 0.12 and maximum differing pixel ratio of 0.002, 96 comparisons passed unchanged. The four changed Appearance panels add the Wheels shortcut next to Restore appearance. All four were reviewed. The previous stored gallery also differed from the base build in 27 other screens. Those 27 reference files came directly from the base build in a separate commit. The four new Appearance references came from the wheel branch. The tolerance and production vehicle art are unchanged.

QA also revealed two navigation issues. A dealer remount could return to the first vehicle after a purchase and the floating home header could cover the recovered reward button. The dealer now falls back to the selected car, and the home header stays below the pending reward row. No settlement rule changed.

## Release review

No blocking defect was found in the local wheel checks. The source and public asset scan found none of the supplied brand identifiers or product names. Original vehicle art, simulation, settlement, tire hardware and race timing code remain unchanged.

- The supplied research pages returned HTTP 403. The artwork uses the written directions. Design 04 remains an independently editable provisional five-spoke interpretation.
- The 300-credit price, profile-wide unlock, two visual sizes and display-only high-speed rotation curve are choices to review in the preview.
- Mobile evidence comes from browser emulation. A hardware playtest could further assess spoke readability on low-density screens.
- Only a preview from this draft branch is authorized after CW08. GitHub Actions are intentionally skipped. Merge and production remain subject to explicit approval.
