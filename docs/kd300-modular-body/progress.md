# Implementation log

## KB01 · Reference library and existing body audit

The initial inspection used the merged PR #18 on main, 7235c2d. The original FR08 report recorded incomplete browser coverage. This check used the production server from that tree on port 3291 with distinct directories for each Playwright run. See [mounts](mounts.md), [source access](reference-library.md), [baseline hashes](factory.json), [legacy changes](legacy.png) and [audit](README.md).

* Node 22, local lint and type checking passed. All 866 tests in 119 files passed. Cleanup passed 1/1 and catalog smoke passed 18/18. The release prebuild and Next production build passed. The first-load estimates were 207 kB for the garage, 206 kB for the shop and 201 kB for play.
* The initial visual run passed three cases. Four galleries had stale images after the factory-only UI change. Reviewed the actual desktop, phone, tablet and landscape outputs before replacing 16 affected garage, dealership, customization and build snapshots. The rerun passed 7/7, including the 22 viewport sweep and identical time slips. No threshold changes.
* Catalog passed 56/57 initially. The WebKit drive conversion and race exceeded 110 seconds of wall time in the software renderer. Matched the existing 420-second WebKit race budget and reran that case successfully in 2.1 minutes. The test retains the original simulated duration, configuration, wallet, staging, finish and history checks.
* The 97-file preservation inventory and the nine new factory image checks passed. The restricted proxy blocked all supplied research websites. The three supplied photos, the local artwork and the game geometry are the observed sources.
* Deployment is disabled for this branch in vercel.json. Intermediate commits stay local. The sole PR workflow listens to PRs and pushes to main. The final tip must retain the skip directive.
* Gameplay passed 46 cases with the three pre-existing Chromium-protocol cases skipped on WebKit. Those interactions ran on Chromium. No outstanding failed browser case remains on the FR merge. The FR08 verification gap is closed locally. No separate FR deployment was made.

## KB02 · Modular body registry and architecture

* Added the catalog and fitment resolver in src/game/domain/body, optional per-vehicle selections, validated checkout, preview, installation and restoration through store.ts, progression.ts and the profile repository. Paid unlocks use the existing registry. Selection order is stable in visualLayout.ts. The resolver retains hidden children and maps free numeric selections without a write.
* Registry preservation checks now verify the original digest and the reviewed addition in registry.json. All 53 previous IDs and 102 appended IDs are checked in order. All 97 source digests passed. Typecheck, nine factory samples, 115 cosmetic tests and 10 targeted catalog, asset and preservation tests passed.
* The separate FR performance probe initially hit the game's frame delay guard. Repeating on an idle worker recorded 59.57, 59.54 and 30.01 FPS. See [raw measurements](fr-performance.json). No clock settings changed.
* Registered parts remain out of the UI pending finished art. Prices for new designs are proposed credit amounts. Existing prices remain unchanged.

## KB03 · Bumpers, grille and exposed structure

Split factory valances in d300.ts. body/bumpers.ts builds the rails, flanges, fasteners, cooler, grille, lip, support and replacement skins on the same grid. body/paint.ts supplies raster cutouts and twill. A deleted nose shows the carrier and radiator. The rear step can come off independently. Reviewed the [27 crops](bumpers.png) including the two exposed assemblies. The script checks 150 distinct bumper and grille combinations at 1×, with 27 preview selections at 3×. No duplicate non-default image. Typecheck, targeted ESLint and all nine factory comparisons passed.

## KB04 · Detachable panels

Added hood vents, raised sections, exposed engine and charge pipe, independent door, quarter-light panel, handle and tailgate layers, ribbed load box and separate axle arch geometry. Gloss and matte use different contrast on a diagonal two-over-two twill. Inspected [36 actual crops](panels.png). The initial engine underlay showed below closed hoods and stock handle masking left a paint patch. Restricted engine detail to the open bay and separated the stock latch. Rechecked both details. The 36-crop run found no duplicate replacement, and typecheck, focused lint and nine factory checks passed.

## KB05 · Exhaust, aero, lighting and drag accessories

* Added body/exhaust.ts, cabin.ts, equipment.ts, brakes.ts and inspection.ts. Composed custom windows, cage, nets, sill, aero, lamps, load box, parachute and individual fittings. Six outlet paths route existing heat and haze with no new flame event. Hood and fender exits use a collar, the side route sits outside the rocker and the rear paths run beneath the step. Each route accepts all metals and tips. The selected caliper replaces only stationary brake colours behind moving rim faces.
* Inspected the [176 actual selection crops](all.png). Initial exhaust detail crops stayed at the rear on other routes. Changed the shared inspection function to follow the active outlet and reviewed the corrected images. At 1× and 3× every non-default variant differs from factory and other individual replacements. The nine factory images, focused lint, typecheck and 41 catalog and art tests passed, including all 150 exhaust layout, metal and tip keys.

## KB06 · Shop, inventory and garage

BodyShop shares the existing wallet and bay with the garage. The bilingual picker exposes 11 body sections plus the existing wheel shop. Player-specific crops come from the HD rasterizer, with the current paint, rims and hardware. Preview, compare and cancel are read-only. The garage links to individual components in place of a combined kit selector. The CP06 and graphics QA paths now fit four individual pieces.

The first 568 × 320 run clipped the reset action by 11 pixels. Compacted the shortest landscape panel. Rebuilt and verified all 9 targeted browser tests (CP05, CP06, KB06 on desktop Chromium, phone Chromium and mobile WebKit), lint and typecheck. All six [shop captures](shop) have matching panel and content heights. Inspected the Thai and English portrait views, desktop, 844 × 390 and compact layouts. No console or HTTP errors in the shop capture.

## KB07 · Save migration, scene parity and isolation

Legacy indexes resolve at read time. A free style edit only clears its own overrides. A replacement tip takes visual precedence while retaining functional headers. Backup, inventory, active tournament and profile guards remain in the shared repository. Body and brake selections have independent, ordered texture keys. The inspection dialog, tune chart, dyno sweep and results now show the shared vehicle. The race canvas uses the same key through rollout.

* Passed 32 targeted profile, migration, dependency and tournament tests. Exercised forged amounts, insufficient credits, retry, fresh duplicate order, profile isolation, restoration of a real backup and refusal of wallet rollback.
* All four fixed-tick tests passed. For each of 176 selections a reloaded truck with a rear rim, split tires, installed hardware and tuning matched its quarter-mile control in input and state digest, full mechanical setup, rating, finish, win and loss settlements. The original six-wheel checks still run over three distances.
* Production build, typecheck, focused lint and a desktop browser race passed. [Race captures](race) show the deleted nose, carbon hood and wheel fitments at burnout, stage, both race orientations, finish, braking and results. The test compares the exact garage key in each scene, inspection, tuning and dyno. Reviewed all four temporary gallery outputs before replacing 36 intentional changes to appearance, inventory, dyno and result views. Kept prior race baselines. Final snapshot assertions run in KB08.
