# FR03 — Predefined Vehicle Preset Removal

Removed the complete-build selector and production planner (Factory Stock reference button, Street Diesel, Drag Street, Pro Diesel Drag), not the actual factory configuration. Canonical stockConfiguration/acquire remain unchanged. The old preset URL resolves to Overview; manual tuning presets remain unchanged.

The profile repository no longer grants inventory changes through bundled service transactions. Individual part purchases, sales, conversions, cup entry, historical ledger retry and appearance restoration retain their existing paths. Existing installed parts and saved configurations are not reset. FR07 will verify full save migration.

Historical loadout definitions are test-only and reconstructed with individual stock/toggle operations and conversionPreview. Existing benchmark and preservation tests now reference the test-only helper. The removed bundle pricing tests are replaced by saved-loadout and rejected-service transaction checks. Browser tests use individual purchases and legacy URL fallback instead of complete build selection.

A minimal Garage navigation change was necessary in FR03 to eliminate the runtime dependency; broader UI cleanup and documentation updates belong to FR04. No new cosmetic parts, changes to prices, tuning, physics, models, or actual save schema.

Static audit included known production references, the tests from FR01 and sharedPreservation.test.ts discovered during FR03, and targeted scans of recent PR files/scripts. Local Git clone remains unavailable (DNS), GitHub code index returned no matches; complete tree search and runtime verification are pending. All added/changed tests are unexecuted. [skip ci]; no manual Actions, preview or production deployment. Draft PR #18.

Follow-up scan found the offline `scripts/export-d300.mjs` consumer; it now uses historical test-only loadouts for documentation exports, with no generated assets changed. Added a specific rejection regression for the previously canonical Street Diesel service quote (in addition to arbitrary inventory grants).
