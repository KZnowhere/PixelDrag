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
