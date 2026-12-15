# PVR05 — Shared mechanical and cosmetic preservation

Baseline: f158abef416b1f1eb192f2b39acdd7e36893ae5f

- A single canonical powertrain library supplies the package-only registry and the temporary historical compatibility registry. Six engine IDs and nine transmission IDs remain in the original order. The previously extracted five engines and seven transmissions are reusable engineering definitions, not chassis models; KD30, KD6 and KD4 definitions remain unchanged.
- The temporary registry now contributes only historical chassis, not mechanical content. Store fitment, stock acquisition, appearance lookup, conversion quotes and fitted physics setup resolve registered models through the package-only registry. Historical chassis fallback remains only during PVR06/PVR07 migration.
- Lifecycle package lookup and release content snapshot default to package-only content; no release hash or evidence was regenerated or weakened.
- Existing 47 original parts plus six cosmetic wheel definitions, classification, prices, fitment restrictions, conversion components, free trims, physics equations and asset files were not modified. Functional gold/snow/rose hardware remains distinct from cosmetic rim selections.
- Added regression coverage against CP01 component and part baselines, package release snapshots, all four Kairo recipes, incompatible upgrades, and split-axle cosmetic save/physics invariance. The existing fixed-tick wheel race test remains intact.

Verification: GitHub source/tree review only. Local Node 22 is available, but Git checkout remains blocked by DNS (Could not resolve host: github.com). No TypeScript, lint, Vitest, browser or build results claimed. No PR or deployment requested. Branch-specific deployment suppression remains in place.

Remaining: PVR06 must safely parse unavailable historical saves without complete chassis; PVR07 must remove old fixture consumers; PVR08 must verify the full repository and remove remaining prototype definitions. This is not a completed removal.
