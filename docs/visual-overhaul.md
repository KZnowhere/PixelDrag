# PixelDrag visual and interaction overhaul

## A01 baseline audit

Base 9dc1495 includes merged PRs #1–#8. Earlier local staging experiments are preserved on feat/burnout-launch. This work stays on feat/pixel-art-graphics-overhaul because the repository triggers preview deployments on pushes. PR #8 still reports the Vercel integration. Local verification uses Node 22 and Chromium 156.

Before edits the production build, lint, type checking, 558 Vitest cases and all 33 Chromium desktop/mobile cases passed. On the local 390 × 844 viewport a scripted requestAnimationFrame sampler measured 53 callbacks per second and 17.5 ms median to the first frame showing pressed state over 80 keyboard presses. This measures browser feedback scheduling, not hardware latency.

| Original screen | Height at 390 × 844 | Finding |
| --- | ---: | --- |
| Menu | 1752 | Global profile form, header and duplicated profile actions push links offscreen |
| Profile | 1206 | Identity and stats compete with global creation form |
| Settings | 3247 | Display, audio, input and recovery stacked |
| Garage | 1580 | Stock spec list, no vehicle art |
| Shop | 940 | Unavailable placeholder |
| Play | 7537 | Phaser rectangles, repeated instrumentation, configuration, burnout, staging and results on one page |

The underlying fixed-step physics, both lanes, six roads, all three distances, seven AI difficulties, profile migration and wallet are functional. Stock-only Play, inventory schema without a shop, and the absence of settled race rewards are gaps in the starting checkout. Input already uses independent pointer sources. Interactive focus clears the whole input map, which can interrupt held controls. Scene transitions and overlays must clear transient inputs deliberately.

## Art direction

Draw original side-view sprites on a virtual pixel grid. Midnight navy metal, ice white type, cyan active surfaces, violet shadows, coral rear lights and amber markers are shared across the game. Reuse the selected vehicle in the waterfront, workshop and race. Keep the lanes independent of the camera. Pixel assets are generated or bundled locally. Fonts are distributed with their licenses under public/fonts.

### A02 · Fit the game shell to the visual viewport and move profile controls into the profile scene

The global shell reads the visual viewport and safe areas, keeps the browser zoom available and groups secondary destinations in the pixel menu. The eight layout presets are in `presentation/ui/viewport.ts`.

### A03 · Create the waterfront menu, profile pages and local save loading states

The home scene exposes four dock actions. Profile contains identity, local profile management, career records and credits. The game menu starts a new profile without replacing an existing one. The loader shows the current operation without guessing a percentage.

### A04 · Vehicle assets

The original catalog has placeholder asset strings and authoritative SI dimensions. The new presentation manifest resolves a separate versioned key, silhouette, wheel and trim anchors per catalog entry at 48 px/m. The renderer may extend beyond the bounding box for accessories and reflections. The simulation never reads sprite data.

### A05 · Modular renderer

The shared rasterizer composites the chassis and independently phased wheels. Cosmetic choices select palette, spokes, paint stripe, wing, pipe, cage and aero. No paint parameter enters physics. Damage and drag hardware are optional rendering hooks. The showroom reflection and driver are separate from racing.

### A06 · Workshop

Test cars retain the old free selection flow. Stored builds belong to an owned chassis. A conversion quote adds only components required by resolveInstallation, retaining installed ones. The wallet and garage now commit together after replay and revision checks. Screens sampled at 1280 × 720, 568 × 320 and 320 × 568 fit the viewport. HP/t and full-load crank estimates use the catalog engine functions.

### A07 · Local store assumptions

No base catalog prices or installed parts existed. This branch supplies fictional integer-credit prices (3,100–13,300 per chassis and 250–940 per part), one purchase per chassis model, a half-price sale for uninstalled spares and free styling. Existing conversion labor and parts prices are unchanged. Pickup slicks are excluded. Wheels and exhaust are cosmetic, tire compounds and spring rates enter the simulation. No real currency or network requests. Tested the same three layout samples as the workshop.

### A08 · Calibration

Tuning stores a validated map per owned chassis with one named quick preset. Changes use the simulation ECU, tire, suspension, differential and gearing models. Conversions clear the applied map to avoid engine-incompatible values. The dyno estimates steady-state crank power and torque over 81 RPM samples, without transient spool or losses. Sampled both compact orientations.

### A09 · Course art

A seeded four-layer panorama uses the existing track IDs and SI world distance, with repeatable scenery and an independent road layer. Timing beams align to the nose at the configured distance. Camera projections are tested in tall and wide scenes. Integration with Phaser follows in A10.

### A10 · Axle animation

The Phaser scene owns one low-resolution output texture. Both lanes accumulate independent wheel phase from each simulation tick, including skipped rendering frames. Pitch uses simulated spring travel and wheelbase. Positive slip, rotation and dissipated power gate smoke individually. Optional effects include exhaust flashes, load and brake lighting. Nitrous and body collision damage have no simulation source.

### A11 · Racing cockpit

The Race scene uses a full-width strip, adaptive gauges, independent pedals, track, opponent and drive tabs. The optional test bench retains detailed engineering instrumentation and free driving. With staging assistance enabled, first gear and braking use physical inputs. Pressing gas before green can still cause a red light. All 11 catalog cars completed the quarter in fixed-step automatic tests. Inspected 320 × 568, 568 × 320 and 844 × 390 with the loaded scene.

### A12 · Input

Pointer captures and pressed state remain per physical source. Trigger magnitude is combined with other held sources by maximum. Two mirrored standard-pad mappings, deadzone and D-pad menu navigation use the browser Gamepad API. Hardware verification remains open. Clutch, brake and gas are available together. Automatic mode hides shift buttons on the race screen. There is no installed nitrous system in the catalog, so no fictitious NOS control or thrust is offered.

### A13 · Results and preferences

The primary results view has timing, checkpoint and telemetry tabs. A finished run records one bounded time slip, distance, quarter-mile PB and any actual match outcome. No new XP, unlock or credit settlement is inferred from provisional multipliers. Older settings default the new fields during parsing. English and Thai navigation, key labels, the original settings and profile Unicode support remain available. Some new controls, service messages and technical names are in English. Mobile layout samples cover profile and settings at the two smallest sizes. Existing engineering regression cases use the explicit test bench entry. Functional assertions remain in place.

### A14 · Sound and transitions

Web Audio starts on a keyboard or pointer gesture. Original oscillators provide independent menu, engine, turbo, grip and race cues with separate music and effects gains. Tab hiding suspends audio. The scene loading state is indeterminate because the chunk and local save durations are unknown. Reduced motion bypasses transitions.

### A15 · Resource use

Stable registry keys and two bounded caches retain 18 recent static previews and two courses. Each lane owns its current chassis and a finite set of reusable wheel frames. Smoke is computed from a bounded number of native pixel draws. Phaser renders from the fixed-step snapshots independently of input sampling. Secondary race chrome samples at 10 Hz and publishes phase changes immediately. The browser test now checks the countdown and green exactly at tick 54, avoiding ambiguity from virtual 16 ms frames.

### A16 · Local verification, 14 December 2026

A01–A15 are implemented on the local branch. A16 remains open for cross-browser and hardware checks. This is a review build. The branch stays local while automatic preview deployments are enabled. No PR, push, merge or deployment is part of this handoff.

| Check | Evidence |
| --- | --- |
| Build and static checks | Node 22.24.0, Next.js 15.5.29 production build, ESLint and TypeScript passed. Next also reported that its ESLint plugin was undetected. |
| Domain and application | 594 Vitest tests passed in 67 files. All 11 stock vehicles completed an assisted quarter mile. AI calibration ran three seeds at all seven levels for FWD on the professional quarter mile, RWD on the airport half mile and AWD on the desert mile. |
| Browser workflows | 38 desktop and mobile Chromium tests passed. Coverage includes both gear modes, launch, red lights, the tree at tick 54, burnout by drivetrain, swaps and conversions, installation, removal, sale of the last spare, presets, profile switching, backup, legacy migration and refresh. |
| Input | Keyboard, pointer capture, combined pedals, touch cancellation, orientation changes and emulated gamepad navigation, analog triggers and disconnect. Chromium touch injection exercised throttle with shift, clutch or brake and brake with clutch. Simulated insets at 844 × 390 were 8 px above, 20 px below and 32 px on each side. |
| Race determinism | Two scripted quarter-mile runs compared a desktop keyboard at standard detail and 60 FPS with a phone-sized pointer run at simple detail and 30 FPS. The raw saved reaction time, elapsed time and trap speed matched exactly, as did the displayed splits. |
| Visual review | All seven visual tests passed, including 80 screenshot comparisons across four layouts, two responsive sweeps and the paired race test. Reviewed the menu, workshop, shop, cockpit and results at multiple sizes. A timing fix moved the track, wheel rotation and smoke by one tick. Only the four affected HUD frames were replaced after review. |

#### Responsive matrix

The browser resized the same running scene through every size in each row. The first pass covered navigation, profile, career, dealer, parts, inventory, garage and specs, build, styling, tune, dyno, race selection, rival, burnout, pause and settings. The second pass carried a two-car race through burnout, staging, driving, results, splits and telemetry. Checks cover document scrolling and overflow, control bounds, covered centers, clipped button labels, HUD bounds and pedal overlap. The optional engineering view at `/play?view=bench` retains its scrolling diagnostic tables.

| Group | CSS pixels tested in Chromium | Screenshot size and device pixel ratio |
| --- | --- | --- |
| Phone portrait | 320×568, 360×640, 375×667, 390×844, 412×915, 430×932 | [390×844, 2×](../e2e/art-baselines/phone-hud.png) |
| Phone landscape | 568×320, 640×360, 667×375, 844×390, 915×412, 932×430 | [844×390, 2×](../e2e/art-baselines/landscape-staging.png) |
| Tablet | 768×1024, 1024×768, 820×1180, 1180×820 | [768×1024, 1×](../e2e/art-baselines/tablet-garage.png) |
| Desktop | 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440, 3440×1440 | [1280×720, 1×](../e2e/art-baselines/desktop-menu.png) |

All six main routes matched the 390 × 844 viewport in the post-change measurement. The former 7537 px Play page now occupies 844 px in that sample. The [baseline gallery](../e2e/art-baselines) stores CSS-pixel images. The tests load a fixed profile ID, wait for fonts and canvas resize, reduce decorative motion and advance the racing clock explicitly.

#### Performance measurements

The pre-burnout keyboard sampler at 390 × 844 observed the pressed state on the next animation callback for 80 of 80 presses. Median time was 16.8 ms with 60 callbacks per second, compared with 17.5 ms and 53 callbacks per second at baseline. The sample measures software feedback scheduling. It cannot measure display or controller hardware latency.

In a separate live Rookie race, a browser observer counted new canvas tick markers for six seconds after green. Before the fix, the Phaser frame limiter discarded fractional frame time and produced 42.3 redraws/s on desktop and 41.3 on the narrow viewport. The scene now draws the latest simulation state and skips alternate ticks at the lower setting. Resize, pause and tree changes bypass that skip.

| Headless Linux Chromium 156 | Cap | Track redraws/s | Simulation ticks/s |
| --- | ---: | ---: | ---: |
| 1280 × 720 | 60 | 59.7 | 60.1 |
| 390 × 844 | 60 | 60.0 | 60.1 |
| 390 × 844 | 30 | 29.8 | 60.0 |

These are short samples of canvas updates. Actual GPU presentation, endurance, memory use on low-end phones, hardware vibration and audio quality on device remain unverified.

#### Repeat the checks

Run from the project root after `npm ci` on Node 22. Use the normal Playwright browser install on a supported host. This workspace used `CHROMIUM_PATH=/usr/bin/chromium` and a local production server. The optional `E2E_URL` and `VISUAL_URL` variables allow the respective suites to reuse that server.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit firefox
npm run test:e2e -- --project='*chromium' --workers=2
npm run test:visual
npm run test:e2e -- --project=mobile-webkit
TEST_FIREFOX=1 npm run test:e2e -- --project=desktop-firefox
```

Inspect expected, actual and difference images before accepting a change. For intentional changes, scope `npm run test:visual -- --update-snapshots=changed --grep 'desktop'` to the relevant layout. Review each changed file, then rerun the comparison without update flags. Font rasterization can vary by platform.

#### Open verification and feature boundaries

- Playwright's browser download host returned HTTP 403 for Firefox and WebKit. The Chromium Pixel 7 emulation and viewport checks do not establish compatibility on Android or iOS. Standalone PWA mode, physical phones and tablets, touch laptops and physical gamepads have not been tested here.
- The starting game provides difficulty multipliers without a race reward settlement engine. Results preserve money, XP and unlocks. A finished run saves timing and statistics. Prize and XP payouts, nitrous and collision damage cannot be verified against a live system in this checkout.
- Styling, part prices and ownership rules follow the local assumptions under A07. Stage assist and automatic shifting are on by default. Pausing a timed run ends that attempt. Some new interface labels still use English when Thai is selected.
- The regression suite samples defined layouts and settings. Additional large-text, screen reader, onscreen keyboard, cutout and unusual controller combinations still need hands-on review.

## Extending the artwork

Paths below start at `src/game`. The authoritative catalog, vehicle configurations and save IDs stay independent of pixel coordinates. The [asset registry](../src/game/presentation/art/assets.ts) collects versioned assets and cache helpers. Keep the generated artwork local and record source, license and version for replacements.

1. **Vehicle.** Add the real dimensions, configuration and stock definition in `domain/vehicles`. Define a distinct silhouette and stable art ID in `presentation/art/manifest.ts`. Multiple vehicles in one category need separate ID and silhouette entries. Use the 48 px/m scale and measure both axles from the nose. Draw body details in `presentation/art/car.ts`. Run the catalog and manifest tests and inspect both wheels at rest, under acceleration and during burnout.
2. **Cosmetic or part.** Append a choice to `styleOptions` in `domain/workshop.ts` so stored indices keep their meaning. For purchased items add a stable ID, slot, price, fit rules and appearance in `domain/store.ts`. Bind the preview in `presentation/vehicles` and draw the layer at its manifest anchor. Both preview and race use the same body and wheel functions. Check save, reload, removal and resale.
3. **Track.** Define the road and stable ID in `domain/racing/tracks.ts`. Add the palette and seeded tile layers in `presentation/art/course.ts`. Keep beam placement in world coordinates. Update the registry test and inspect the seam, start and finish across tall and wide cameras.
4. **Interface and sound.** Add crisp icon paths and accessible names through `presentation/ui/Pixel.tsx`, reuse the shared controls, and define theme rules in `src/app/globals.css` from the repository root. Place licensed fonts and their notices together in `public/fonts`. Register sound cues in the asset list and synthesize them through `presentation/audio`. Respect mute and reduced motion. Add a gallery state for each new screen.
