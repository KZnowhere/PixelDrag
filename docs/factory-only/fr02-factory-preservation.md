# FR02 — Factory Configuration Preservation

## Canonical factory contract

The existing architecture already has a single authoritative factory path: the released D300 content package supplies chassis and component IDs; vehicleRegistry.stockConfiguration derives the immutable configuration; store.acquire creates the owned vehicle from that configuration. Store.tsx uses the same stock configuration for dealership specifications and an empty Look for the showroom. Owned appearance derives from the saved car; visualLayout.resolveLook supplies manifest defaults.

FR02 therefore retains this architecture rather than adding a competing factory registry or a second D300 definition. The FR01 baseline is an audit snapshot, not a runtime configuration. No production source changes are necessary in this milestone. The Factory Stock recipe still exists until FR03 and is not the authoritative acquisition path.

Protected contract: Kairo D300 (kairo-d300-ec-2026), KD30-T, KD6 manual, RWD, 12,500 credits, 1,790 kg, 3.125 m wheelbase, 0.68 m CG height, 215/70 R15 street tires at 205 kPa, factory suspension and gearing, zero initial ride-height offset. Factory appearance is the existing manifest default, not a new paint choice.

## Regression tests added

`src/game/domain/vehicles/factoryPreservation.test.ts` adds four cases:
1. Canonical stock purchase, immutable configuration, no installed items, duplicate acquisition rejection and saved configuration round trip.
2. Factory drivetrain, mass, gearing, tires, suspension and ride-height limits.
3. Equal resolved showcase cache keys for new stock-owned and showroom D300.
4. Existing inventory is not automatically fitted on purchase; appearance restoration preserves manually fitted performance parts, tune and inventory.

The tests do not import kairoBuilds or planKairoBuild, so they can survive removal of those recipes in FR03. They do not prevent future released models from having their own canonical factory definitions.

## Evidence and limitations

Compared FR01 base e9fd905 against the branch at FR01 head 233eebc: all 17 protected source paths were absent from the changed-file list; only FR01 audit, baseline and branch-specific Vercel configuration differed. Inspected current catalog, acquisition, Store, fitment, physics, visual resolution and appearance restoration sources.

Local Git access was attempted again: git ls-remote https://github.com/KZnowhere/PixelDrag.git HEAD returned Could not resolve host: github.com. Node v22.16.0 is available, but the repository and dependencies could not be cloned. Four new Vitest cases are authored, not executed. Full lint, typecheck, unit/integration, build and browser/visual verification remain pending. The static showcase-key comparison is a test assertion, not captured pixel evidence.

No presets removed, no player save or production asset modified. No GitHub Actions dispatched. Keep the existing Vercel branch hold and Draft PR through FR07; final preview only at FR08. Next: FR03 removal of the three non-factory recipes and the bundled application path, following the full dependency scan required by FR01.
