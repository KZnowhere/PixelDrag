# Graphics V2 verification

The base is main at b59b7cdd5fbf5b0ef4f0f94a90a344371e6b6284. The only registered vehicle is Kairo D300 Extended Cab 3.0T, `kairo-d300-ec-2026`. Build choices, AI identities and track opponents share this package. The registry contains six engines, nine transmissions, 53 parts and six neutral wheel designs. No historical chassis were registered or drawn.

## What changed

The truck now has a dedicated HD body painter with independent glazing, door and bed seams, stamped panels, handles, wheel wells, lamps, mirror, underbody, interior and existing attachment variants. The workshop, dealership, menu and race use the same axle transforms. Finish and environment affect reflections on the shell, glass, metal and trim. Contact shadows and lights follow placement and brake state. Angular speed, suspension travel, tire slip, engine state and position drive the effects on the strip. All six courses have layered scenery, surface detail, improved staging and finish furniture. The bay camera supports close inspection and comparing changes before purchase or application.

Source inventory and generated files are counted separately.

| Inventory | Result |
|---|---|
| Original files in public/assets | 48 PNGs including 42 wheel files and six vehicle files, plus two JSON files. All 50 retained byte for byte |
| Remastered renderers | One D300, six wheel designs and factory wheels, visible trim, brakes and tires, waterfront and six courses. These are drawn at runtime |
| New files in public/assets/hd | Six 96×96 wheel thumbnails, two workshop compositions and one dealership. Nine PNGs total, 266,727 bytes |
| Other application artwork | One SVG app icon, fixing the GR01 favicon request |
| Legacy and missing content | 50 original files kept for source, release and fallback compatibility. Zero obsolete chassis, files removed or missing |
| Preservation checks | 97 original files matched their hashes. Catalog identifiers, paint and glass sources, authored geometry and mount metadata matched the inventory |
| Derivative checks | 43 source PNG exports including the contact sheet and nine HD exports matched. Verified 576 native and 1,152 HD axle frames across designs, sides and angles |

Comparison sheets and browser baselines are excluded from production counts. The signed release files and fitment checks remain in force. [PVR08 notes](../pvr08-integration.md) cover the earlier TypeScript, test setup, wallet and pending-result failures. An additional display correction makes the burnout panel read the fitted drivetrain. Historical claims still require an explicit action on a durable pending record. Tests include an archived career win, an archived cup result and a rejected new historical write.

## Resource measurements

The same modified vehicle drove a real-time solo run in headless Chromium at 1280×720. [GR01 data](baseline.json), [GR09 data](after.json) and [integrated data](integrated.json) come from graphics-qa.mjs. The observer counted changes to the race canvas tick over 3.2 seconds. Resource timing records the last JS, font or PNG response on the local race route. Garage latency covers a color change and two animation frames. These short observations include browser scheduling.

| Metric | GR01 | GR09 | GR10 |
|---|---:|---:|---:|
| Strip paints per second | 59.70 | 58.05 | 59.93 |
| Mean interval | 16.75 ms | 17.23 ms | 16.69 ms |
| 95th percentile interval | 17.80 ms | 20.50 ms | 18.90 ms |
| Last sampled resource response | 133.8 ms | 126.9 ms | 117.4 ms |
| Median garage interaction | 33.3 ms | 33.7 ms | 49.9 ms |
| Used JavaScript heap | 16.75 MiB | 16.54 MiB | 19.00 MiB |
| Next static output, apparent bytes | 2,486,515 | 2,492,765 | 2,492,835 |
| First-load JS, garage / shop / play | 204 / 202 / 200 kB | 209 / 207 / 202 kB | 209 / 207 / 202 kB |

Reading the PNG headers gives 518,526 original pixels (210,021 bytes compressed) and 1,207,296 new pixels (266,727 bytes compressed). Decoding all of each group to RGBA8 would take 1.98 and 4.61 MiB respectively. The page loads the selected backdrop as needed.

Cache sizing uses four bytes per pixel. At the largest D300 grid, ten 897×291 shells require at most 9.96 MiB and 192 wheels at 99×99 require 7.18 MiB. Two standard scenery entries, each with four 1280×480 planes, take 18.75 MiB. The 1200×800 scene limit and 1920×1200 output limit bound those surfaces at 3.66 and 8.79 MiB respectively. These are allocation estimates. Browser compositing, intermediate resources and GPU overhead are outside those calculations. Memory samples below cover JS heap and the observed canvas dimensions only.

The integrated modified-truck run used more JS heap than GR01 and the median garage change took an extra display frame. The two post-change captures also show run-to-run variance. These observations cannot establish a sustained 60 FPS guarantee or a leak. The ten generated Next pages share 103 kB of first-load JavaScript. The static output figure excludes public assets and test evidence.

### Frame limit investigation

The [first device pass](profiles-before-fix.json) found 59.30 strip paints per second at the 30 FPS setting in landscape. Phaser returns the scaled display height as 470.00000000000006 for the 306-pixel texture in that composition. Comparing it directly to 470 forced a repaint on every frame. The scene now compares the requested dimensions from the last paint. The renderer still draws immediately when size, motion preferences or race phases change. No elapsed time or simulation inputs depend on that cache.

A subsequent portrait benchmark ended with a detached 1×1 surface. That sample was discarded. The benchmark now checks the saved display settings, waits for the launched state, and rejects inactive or detached samples and over-limit painting. Standard and Simple numbers come from fresh stock vehicles, separate browser contexts and one 4.2-second measurement window each.

| Stock vehicle | FPS | Mean / p95 in ms | Paints | JS heap | CSS surface → backing | RGBA8 bytes |
|---|---:|---:|---:|---:|---|---:|
| Desktop 1280×720 Standard 60 | 56.95 | 17.56 / 22.70 | 240 | 16.50 MiB | 1280×475 → 1280×475 | 2,432,000 |
| Portrait 390×844 Standard 60 | 57.42 | 17.42 / 18.90 | 241 | 16.61 MiB | 390×419 → 780×838 | 2,614,560 |
| Landscape 844×390 Simple 30 | 29.64 | 33.73 / 35.50 | 124 | 18.30 MiB | 844×235 → 1688×470 | 3,173,440 |

[Final measurements](profiles.json) used a separate cold Chromium process per viewport. An earlier attempt timed out waiting for green and another ended without an active portrait sample. The final driver allows the staging HUD to settle before pressing Start tree. The simulation's existing delay and launch rules stayed in effect. The cold browser resource timings include all resources and should be compared separately from the filtered modified-vehicle measurements.

## Local verification and limitations

Tested the production application with Node 22.24.0, Next 15.5.29, system Chromium 156 and Playwright WebKit on Linux. The catalog projects use desktop Chromium, Pixel 7 emulation and iPhone 13 emulation. The two E2E commands and individual checks below cover the repository's combined regression runner. Counts for focused suites and retries overlap the parent suites.

| Local command | Result |
|---|---|
| `npm run test:prototype:cleanup` and `npm run test:catalog:smoke` | 1 and 18 passed |
| `npm run lint` and `npm run typecheck` | Passed |
| `npm test` | 842 passed across 115 files |
| `npm run validate:vehicle-releases` and `npm run test:cosmetics` | 5 and 108 passed, included in the 842 |
| `npm run build` | Passed, 10 pages. Pre-existing warning about Next's optional ESLint plugin |
| `npm run test:e2e:gameplay` | 45 passed on the full run, one wall timeout passed on rerun, three platform-specific skips |
| `npm run test:e2e:catalog` | 53 passed on the full run and one WebKit wall timeout passed on rerun |
| `npm run test:visual` | 7 passed including all 104 screenshots and 22 viewport sizes |
| `node scripts/graphics-delivery.mjs URL` | 59 of 59 PNG and JSON files served byte for byte |
| `node scripts/graphics-qa.mjs URL OUTPUT` | Profile, dealership, garage, kit, wheels, burnout and live drive across three sizes. No console, request or page errors |

The career double race needed 2.2 minutes and the WebKit wheel and runoff case took 3.5 minutes on rerun. Their runner deadlines were extended without changing virtual time or race assertions. The three WebKit exclusions use Chromium-only CDP touch injection or safe-area emulation. Their Chromium equivalents ran. The timed gallery now sends inputs on whole Playwright frames, keeping the original 1.93-second HUD assertion. The resize sweep now exercises both the pending reward and the claimed result before opening Splits. No screenshot tolerance changed.

The frame cap correction was followed by another lint, typecheck, full unit and integration run, build, asset delivery check, driving capture, complete visual suite and four targeted gameplay checks. The 60 and 30 settings produced matching time slips, splits, stored elapsed time, reaction and trap speed on desktop, portrait and high-DPI landscape. The wheel isolation tests cover quarter, half and mile timing, performance and payouts with all six designs. The full catalog and gameplay runs preceded the cap correction.

Manual review used contact sheets for 26 scenes at each of four sizes and the stock, modified and track comparison pairs. The stock and modified bodies retain aligned contact patches, the six spoke layouts remain distinct, and the garage and dealer show separate lighting. Portrait and landscape keep the same vehicle and leave the controls accessible. No physical handsets, sustained thermal runs or GPU profiler were available. The checks make no vehicle lifecycle approvals. No GitHub Actions runner was used.

The branch stayed local during intermediate work. Only the review branch on a Vercel preview uses the Git SHA as Next's build identifier. To verify a deployed revision, supply the expected full SHA after the URL to `scripts/graphics-delivery.mjs`. Remote status and any access restrictions belong to the PR report.
