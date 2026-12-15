# PVR03 — Prototype Graphics & Assets Removal (partial verification)

Baseline: 8a734ec3f3ab29b36286bd451d75fbc3b2db08d6. This commit removes generated prototype graphics, not historical chassis or save definitions (PVR02/PVR06/PVR07).

## Changes
- The runtime art manifest enumerates the validated released catalog rather than the combined resolver. Current released vehicle: kairo-d300-ec-2026. Expected active visual manifest count: 1, prototype count: 0.
- Removed 11 category-based silhouette profiles and the generic placeholder body renderer. Manifest creation rejects nonreleased IDs or missing authored art instead of using a midnight category fallback. Future packages need an explicitly authored visual profile and body renderer.
- Existing D300 profile, axle calculations, attachment geometry, paint palette and pickupBody implementation are preserved. Generic wheel primitives and shared rim rendering remain reusable; no mechanical or cosmetic definitions modified.
- Home, garage, shop and race render guards prevent old fixture selections from mounting missing-art paths. Legacy fixture mode is intentionally no longer a valid visual gameplay baseline; migrate it in PVR07. Historical save resolver stays intact for now.
- Wheel comparison exporter no longer renders a prototype car. Removed docs/wheels/vehicles.png (old mixed sheet); replacement must be generated and visually inspected on a runnable checkout. Historical verification reports retained as history; fixture screenshots pending review/replacement in PVR07.
- Added negative manifest tests and release-derived geometry assertions. No production vehicle or wheel PNGs modified. No preview, PR or CI triggered by this task; keep branch deployment disabled.

## Verification
- Local Git access failed with Could not resolve host: github.com. No TypeScript, lint, Vitest, browser, build or image regeneration results are claimed.
- Review the remaining fixture-dependent tests and screenshots before declaring complete. Do not weaken assertions to hide failures. Do not enable preview until PVR08 (or GR10 if integrated) passes.
