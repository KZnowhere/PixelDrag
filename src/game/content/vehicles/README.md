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
Production availability remains empty. VC04 will implement the explicit lifecycle
and release evidence gates; D07–D09 will integrate actual art and audio.
