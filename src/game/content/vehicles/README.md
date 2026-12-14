# Individual vehicle content

One vehicle per content PR. Preserve the stable persisted category IDs in
`domain/vehicles/categories.ts`. Organize new packages as
`src/game/content/vehicles/<category-id>/<vehicle-id>/index.ts`
and register their exported `VehicleContentPackage` once in `vehicles/index.ts`.
Use `src/game/content/components/` for reusable engine and transmission definitions.

## Package requirements

- chassis: existing SI-unit ChassisDefinition; independent model ID, stock engine and gearbox IDs, platform and axle geometry.
- identity: fictional manufacturer, model, trim/variant, year and tags.
- priceCredits: positive integer in-game credits.
- visual: unique model asset ID matching chassis.visualAssetId and manifest path relative to public/.
- evidence: at least one documented reference with scope and evidence kind; estimates are not manufacturer claims.
- compatibleBuilds: optional entries (empty array allowed), each a full same-chassis configuration resolved by shared fitment.
- audioProfileId: optional until sound production.

Keep detailed sources, specification assumptions, component compatibility, tuning,
benchmark results, visual layers and licensing documentation beside each model.
Do not invent benchmark results or asset permissions.
The visual manifest must be at
`public/assets/vehicles/<category-id>/<vehicle-id>/manifest.json`.
Do not register a fake sprite or copy a prototype chassis to populate a category.

## First planned model (not registered)

Category ID: diesel-truck (display label Diesel Pickup).
Vehicle ID: kairo-d300-ec-2026.
Its individual D01–D12 PR will supply actual specifications and original/authorized assets.
No engine or transmission definition for this model is created in VC03.

Registration validates references and stock fitment, but is not release approval.
Register a separate lifecycle record in `vehicles/lifecycle.ts` for each model.
A planning record may exist without a package. Calibration and later stages need
a validated package. Only RELEASED models enter the normal production catalog.
RETIRED definitions and historical save records remain resolvable, but cannot
be newly acquired or selected for normal racing.

## Release workflow (VC04)

Append dated history entries in order: PLANNED → IN_DEVELOPMENT → CALIBRATION →
QA_REVIEW → RELEASED → RETIRED. Calibration and QA may return to development for
corrections. Never skip a gate or promote a prototype.

A release requires nine reviewed evidence reports under
`src/game/content/vehicles/<category>/<id>/release/<gate>.json`:
specification, mechanical, visual, audio, calibration, gameplay, responsive,
persistence, rights. Each JSON report must contain vehicleId, gate, result
("passed"), reviewedBy, reviewedOn, contentSha256, and nonempty summary.
Record the SHA-256 of each exact report file in the release approval.
The approval also records reviewedBy, reviewedOn, contentSha256 (the SHA-256 of
releaseContentSnapshot for the resolved package) and manifestSha256.

The public vehicle manifest is JSON with schemaVersion: 1, vehicleId, assetId,
and files: an array of { role, path, sha256 }. Paths are relative to public/,
confined to the model's asset root. Required roles: body, paint-mask, windows,
front-wheel, rear-wheel, thumbnail, audio; additional model-specific assets
may use role "extra". The manifest itself and each listed asset are checked
against their exact SHA-256 bytes. Keep original or authorized artwork and
audio only. D07–D09 own renderer/audio integration; a manifest does not render
a vehicle by itself. The visual/gameplay/audio reports must document verified
integration, not just asset existence.

Run `npm run validate:vehicle-releases` locally before a normal build; the
prebuild script runs this same check. The check validates actual file contents,
hashes, and evidence shape; it cannot independently certify artistic quality,
legal rights or that a human-written report is truthful. Do not fabricate reports.
If shared components or the model package change, regenerate and review the
content snapshot and affected evidence before release. Runtime availability uses
validated metadata; the local build gate is mandatory for supported release builds.
No GitHub Actions are dispatched during the requested CI pause.
