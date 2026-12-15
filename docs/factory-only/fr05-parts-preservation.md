# FR05 — Mechanical & Cosmetic Parts Preservation

## Verified static evidence

At FR04 head dc66f37aa120ea2fd6920b22896667e3869cd499, all 16 remaining FR01 protected source and manifest blobs match their original Git SHA exactly. The seventeenth path, the retired production recipe module, is intentionally excluded following FR03. All 47 original part rows were parsed from store.ts and dieselParts.ts and compared exactly against FR01 (ID, slot, name, price, stat, order). Existing CP01 classifications: 37 mechanical, 9 functional, 1 cosmetic; six additional independently equipped cosmetic wheels at 300 credits each. Total 53 catalog entries, not counting free trim choices. 15 legacy truck trim fields remain intact. See fr05-verification.json for the immutable comparison record. The existing six engine and nine transmission IDs and ten conversion-component prices remain in the CP01 baseline; this does not mean all powertrains are compatible with every configuration.

No production part definitions, renderer, factory geometry, physics, tuning, pricing, transaction APIs, or save schema changes were required. The FR03 bundle removal did not remove any actual hardware or free trim option.

## Regression protection

Added factoryOnlyPreservation.test.ts with five cases: original catalog/classification identities and wheel designs; individual compatible fit/remove across stock and supported converted configurations; every legacy free trim index independent of tuned performance; combined carbon hood, cosmetic exhaust, split rims and functional hardware surviving factory appearance restore; individual AWD and drag transmission conversion. Existing CP/PVR and historical benchmark tests remain in place. Tests operate on isolated fixtures, never real profiles.

## Handoff to KB phase

Keep catalogParts/partRegistry and wallet transactions authoritative for owned SKUs. Current style choices are free numeric indexes; do not change their meaning or require players to buy them again. Future modular cosmetic slots should use additive stable IDs, explicit removal states, typed compatibility and render metadata outside the strict five-field part rows. Extend the registry/classification validator deliberately for new visual bindings; do not put physical modifiers into cosmetic metadata. Retain functional wheels/tires/header effects and separate the exhaust tip from mechanical exhaust. Reuse existing per-vehicle appearance resolver, manifest anchors and cache keys; add new body layers/keys only in KB. Factory restoration must remain cosmetic-only and preserve paid inventory, mechanical configuration and tune. Existing 48-entry installed-list validation and independent rim storage are boundaries to review for expanded modular storage, not reasons to change save format here.

## Verification limitations

Local git ls-remote again failed DNS (github.com); no checkout or dependencies available. Static blob checks and row comparisons completed via GitHub; no Vitest, TypeScript, lint, build or browser tests executed. No preview or production deployment, no manual GitHub Actions, [skip ci]. Draft PR #18 continues to FR06.
