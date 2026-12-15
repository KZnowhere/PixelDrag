# PixelDrag HD graphics V2

## GR01 audit and rendering contract

Main b59b7cd supplies one released package, Kairo D300 Extended Cab 3.0T. The previous local graphics work used an older registry. Reconcile its shared drawing tools and the independently authored D300 with PVR08, without porting fallback bodies, old galleries or model fixtures. A configuration changes one truck. Release approval and authored asset requirements still apply to future vehicles.

| Decision | Assets and code |
|---|---|
| Retain | All 48 signed or source PNGs, both JSON manifests, wheel masks, stock artwork, part IDs, paints, appearance data and fitment. Keep original 1× export and low-cost fallback. |
| Upgrade | The package-specific body painter, glass, lighting, wheels, tire and attachments. Derive six detailed previews from the same wheel profiles. |
| Reconstruct | Smooth panels at master size, a lit service bay, showroom, waterfront and strip layers drawn directly at target detail. |
| Replace | Single-resolution composition, repeated paint work per wheel pose and universal nearest-neighbor filtering. |
| Remove | No shipped file is obsolete. Do not use historical fleet exports or revive an unavailable renderer. |

The package owns the dimensions and identity. The art manifest computes the two axles, suspension, exhaust, lighting and panel mounts at 48 logical units per metre. Keep this space independent of backing texture density and viewport size. Project side views with the same anchors on all screens. Preserve the packaged paint mask and window references. Reuse the D300 painter as the runtime source of those layers.

Resolve an equipped or preview look once. Cache the shell separately from each axle and its 48 rotation phases. Compose onto a grounded platform or a moving track. Only the Phaser scene reads tick snapshots for wheel speed, load and effects. No rendering value enters the simulation or saved profile. Keep quality decisions at the presentation boundary. Verify in real browsers, compare only against released-truck captures and chart elapsed frame time separately from fixed simulation steps.

Run `node scripts/graphics-preservation.mjs` to compare the catalog, paths, dimensions, attachment points and SHA-256 checksums to [the release inventory](preservation.json). Baseline capture uses `node scripts/graphics-qa.mjs URL OUTPUT`. Original local build measured 2,486,515 bytes of static output. The 1280×720 Chromium baseline recorded 59.70 FPS, 16.75 ms per frame, 17.80 ms p95, 16.75 MiB used JS heap, 133.8 ms to the last sampled resource and 33.3 ms median paint interaction. The browser flagged a missing favicon.

## Reviewing the change

Start with the [milestone log](milestones.md), [commits and files](changes.md), [local verification report](verification.md) and [PVR08 corrections](../pvr08-integration.md). These pairs show the released vehicle on the production build before the new renderer and on the integrated build. Both sides use real profiles and the same dealership, appearance and driving actions. The race captures use wall time, so their instrument readings can differ by a few ticks. The deterministic browser test compares actual slips separately.

| Before and after | What to look for |
|---|---|
| [Body and wheel close-ups](vehicle.webp) | Cab glazing and stamped doors, stock steel wheels, Drag trim, twin spokes and six shop choices |
| [Garage and showroom](bays.webp) | Flooring and contact, different light at the dealer, live wheel fitment |
| [Strip and landscape](racing.webp) | Staging, burnout, trackside depth, desktop and mobile racing |
| [Portrait](portrait.webp) | Side view with the same chassis and axle positions |

[Density grid](grid.png) · [Truck](truck.png) · [Six configurations](variants.png) · [Lighting](lights.png) · [Track samples](strips.png) · [Browser snapshots](../../e2e/art-baselines)

The grid, truck, configuration and lighting sheets are renderer samples from their respective milestones. Track samples use controlled poses to compare scenery and effects. The browser snapshots and paired comparisons show the running game.

## Reproducing the evidence

Use Node 22, the locked dependencies and Playwright browsers. For a system Chromium, set CHROMIUM_PATH to its executable. Store captures outside the repository while comparing builds. Run the same graphics-qa.mjs from the final checkout against the GR01 production server and then the integrated server. For comparable measurements keep build jobs and concurrent browser suites idle.

```sh
npm run export:graphics -- --check
npm run export:wheels -- --check
node scripts/graphics-preservation.mjs
node scripts/graphics-frames.mjs
node scripts/graphics-delivery.mjs "$GAME_URL"
node scripts/graphics-qa.mjs "$BASELINE_URL" "$REVIEW/before"
node scripts/graphics-qa.mjs "$GAME_URL" "$REVIEW/after"
node scripts/graphics-comparison.mjs "$REVIEW" "$REVIEW/pairs"
node scripts/graphics-profile.mjs "$GAME_URL" "$REVIEW/profiles.json"
VISUAL_URL="$GAME_URL" npm run test:visual
```

Use `npm run export:graphics` without the check flag only to rebuild the nine HD derivatives. The signed vehicle package and wheel exports keep their existing review process. The new browser snapshots record visual regression expectations only. They confer no vehicle release approval.
