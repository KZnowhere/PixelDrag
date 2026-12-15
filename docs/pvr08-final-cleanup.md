# PVR08 — Prototype source removal and regression gate (implementation partial)

Baseline: df3ce35aba4f0e4448c94234cbc516677dbf8723 (PVR07). This change is not release approval.

## Implemented
- Removed src/game/domain/vehicles/stock.ts (all eleven historical chassis), the standalone prototypeVehicle definition, DEFAULT_VEHICLE_ID, the separate combined registry and the deprecated empty fixtureCatalog export. vehicleContent and vehicleRegistry are aliases of the sole package registry, not additional registries. registryForVehicle rejects unregistered IDs. The retired ID list is historical save metadata only.
- Catalog creation rejects the old fixture flag. No implicit initial vehicle, free preview, fixture ownership bypass, fixture AI policy or category-derived vehicle price remains in the edited runtime paths.
- Migrated registry/lifecycle/release-file integrity tests to isolated Kairo-derived metadata and the preserved component library; migrated selected AI, fitment, rendering-boundary and vehicle-selection tests. Synthetic metadata is not vehicle release evidence or playable content.
- Added a fail-closed source cleanup test and integrated it into the local full regression runner. Removed 100 obsolete pre-release visual snapshots, superseded by the separately named released-D300 snapshots which must be regenerated and reviewed on a runnable browser. All browser test suites remain enabled.
- Compared 104 protected files (public assets, content packages, shared components, physics, powertrain and parts) against PVR07: all Git blob hashes unchanged. No production release evidence modified.

## Remaining release blockers
- Local Git checkout still fails with DNS resolution of github.com; a separate archive retrieval attempt also failed. Dependencies and a runnable checkout are unavailable here. No lint, typecheck, unit test, browser test, build, or visual acceptance result is claimed.
- Many old tests and E2E scenarios still use prototype IDs or assume an unowned starter car; these must be individually migrated, with equivalent coverage for FWD/RWD/AWD using isolated mechanical inputs as appropriate. No suite is skipped or suppressed. Some assertions will fail until this is done. Source scan and compile must also be run; connector batch limits prevented a full textual scan of all application files.
- The historical pending race reward case from PVR06 remains blocked for unavailable events. Preserve the entitlement and define/verify a non-destructive recovery policy before release; do not silently grant, discard or compensate.
- A successful local full regression, approved new visual baselines, and a review of remaining archive and competition paths are required before enabling the final Preview. Vercel branch suppression remains active. No PR, merge, production deploy or GitHub Actions execution requested.

## Local release verification
```sh
npm ci
npm run test:prototype:cleanup
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:catalog:full
```

Do not treat the removal of a source model as proof that every system has been validated. Keep this branch unmerged.
