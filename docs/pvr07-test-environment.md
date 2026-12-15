# PVR07 — Test fixtures and development environment cleanup (partial)

Baseline: 6e3c64659eef4cd843ed7877d9d3d8692b82d7e7.

## Implemented
- Normal development, test and production resolve the same released catalog. Removed both prototype build environment variables, alternate Next.js output directory and Playwright fixture server settings. No environment switch can load the old playable prototype catalog.
- Removed the populated fixture catalog (11 entries). A deprecated empty compatibility export remains temporarily so remaining historical tests still compile; it contains zero models and is not selected by any normal environment. Remove the shim after migrating all callers.
- Removed the fixture E2E command; all gameplay and visual test projects still run against the normal build. No test suites disabled or skipped to force green results.
- Default game state no longer auto-selects a prototype. Updated availability, empty/owned catalog, retired blueprint and manifest regression tests to use released content or historical ID-only save records.
- Added a browser helper for ordinary D300 purchase and updated visual gallery model/name and expected base purchase balance. Visual snapshots use a distinct released-D300 name; old baselines are not represented as validated new artwork. Regenerate and inspect on a runnable browser before release.
- Preserved existing package validation and all released vehicle/cosmetic assets.

## Outstanding
- This is an incremental cleanup, not a complete fixture/test migration. Many existing simulation, AI, chassis fitment, browser and visual assertions still depend on historical fixtures, free preview vehicles or prior prototype timing/ratings. They require targeted rework and real test execution; do not restore prototype definitions or suppress coverage.
- Explicit dependency injection and the old compatibility registry/chassis definitions still exist in the source tree. Remove obsolete fixture-only code paths and the 11 chassis definitions in the final coordinated cleanup, then verify no active fallback remains.
- Full repository text audit was limited by GitHub code search returning no matches and connector batch call limits. Local checkout remains unavailable; no typecheck, lint, Vitest, E2E, screenshot regeneration or build run is claimed. Existing tests may fail until migration is complete.
- No PR, GitHub Actions or Vercel Preview requested. Keep branch deployment disabled until successful PVR08.

