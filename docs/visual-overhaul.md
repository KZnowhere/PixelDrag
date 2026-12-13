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

Local TypeScript and focused tests passed for src/game/presentation src/game/application/navigation.test.ts. Integration and visual gates are recorded in the final matrix.

### A03 · Create the waterfront menu, profile pages and local save loading states

Local TypeScript and focused tests passed for src/game/application/profiles src/game/presentation. Integration and visual gates are recorded in the final matrix.

### A04 · Vehicle assets

The original catalog has placeholder asset strings and authoritative SI dimensions. The new presentation manifest resolves a separate versioned key, silhouette, wheel and trim anchors per catalog entry at 48 px/m. The renderer may extend beyond the bounding box for accessories and reflections. The simulation never reads sprite data.

### A04 · Define chassis-specific pixel proportions and accessory mounts

Local TypeScript and focused tests passed for src/game/presentation/art. Integration and visual gates are recorded in the final matrix.

The A05 shared rasterizer composites the chassis and independently phased wheels. Cosmetic choices select palette, spokes, paint stripe, wing, pipe, cage and aero. No paint parameter enters physics. Damage and drag hardware are optional rendering hooks. The showroom reflection and driver are separate from racing.

### A05 · Compose painted side elevations with independently mounted running gear

Local TypeScript and focused tests passed for src/game/presentation/art src/game/domain/vehicles. Integration and visual gates are recorded in the final matrix.

### A06 · Workshop

Test cars retain the old free selection flow. Stored builds belong to an owned chassis. A conversion quote adds only components required by resolveInstallation, retaining installed ones. The wallet and garage now commit together after replay and revision checks. Screens sampled at 1280 × 720, 568 × 320 and 320 × 568 fit the viewport. HP/t and full-load crank estimates use the catalog engine functions.

### A06 · Connect workshop previews and fitment quotes to local profiles

Local TypeScript and focused tests passed for src/game/domain/workshop.test.ts src/game/application/profiles src/game/application/vehicleSelection.test.ts. Integration and visual gates are recorded in the final matrix.

### A07 · Local store assumptions

No base catalog prices or installed parts existed. This branch supplies fictional integer-credit prices (3,100–13,300 per chassis and 250–940 per part), one purchase per chassis model, a half-price sale for uninstalled spares and free styling. Existing conversion labor and parts prices are unchanged. Pickup slicks are excluded. Wheels and exhaust are cosmetic, tire compounds and spring rates enter the simulation. No real currency or network requests. Tested the same three layout samples as the workshop.

### A07 · Add paginated dealerships, parts and fitted inventory with atomic purchases

Local TypeScript and focused tests passed for src/game/application/profiles src/game/domain/workshop.test.ts src/game/application/save. Integration and visual gates are recorded in the final matrix.

### A08 · Calibration

Tuning stores a validated map per owned chassis with one named quick preset. Changes use the simulation ECU, tire, suspension, differential and gearing models. Conversions clear the applied map to avoid engine-incompatible values. The dyno estimates steady-state crank power and torque over 81 RPM samples, without transient spool or losses. Sampled both compact orientations.

### A08 · Apply vehicle tuning and compare calibrated torque and power curves

Local TypeScript and focused tests passed for src/game/domain/workshop.test.ts src/game/domain/powertrain src/game/application/runtime.test.ts. Integration and visual gates are recorded in the final matrix.

### A09 · Course art

A seeded four-layer panorama uses the existing track IDs and SI world distance, with repeatable scenery and an independent road layer. Timing beams align to the nose at the configured distance. Camera projections are tested in tall and wide scenes. Integration with Phaser follows in A10.

### A09 · Draw six layered strips with track furniture, timing lights and finish beams

Local TypeScript and focused tests passed for src/game/presentation/art src/game/domain/racing. Integration and visual gates are recorded in the final matrix.

### A10 · Axle animation

The Phaser scene owns one low-resolution output texture. Both lanes accumulate independent wheel phase from each simulation tick, including skipped rendering frames. Pitch uses simulated spring travel and wheelbase. Positive slip, rotation and dissipated power gate smoke individually. Optional effects include exhaust flashes, load and brake lighting. Nitrous and body collision damage have no simulation source.

### A10 · Animate both racing lanes from axle and suspension telemetry

Local TypeScript and focused tests passed for src/game/presentation src/game/domain/physics src/game/application/runtime.test.ts. Integration and visual gates are recorded in the final matrix.

### A11 · Racing cockpit

The Race scene uses a full-width strip, adaptive gauges, independent pedals, track, opponent and drive tabs. The optional test bench retains detailed engineering instrumentation and free driving. With staging assistance enabled, first gear and braking use physical inputs. Pressing gas before green can still cause a red light. All 11 catalog cars completed the quarter in fixed-step automatic tests. Inspected 320 × 568, 568 × 320 and 844 × 390 with the loaded scene.

### A11 · Drive the tree, burnout and cockpit through the real race lifecycle

Local TypeScript and focused tests passed for src/game/application/assist.test.ts src/game/application/ai src/game/domain/burnout src/game/presentation/racing. Integration and visual gates are recorded in the final matrix.

### A12 · Input

Pointer captures and pressed state remain per physical source. Trigger magnitude is combined with other held sources by maximum. Two mirrored standard-pad mappings, deadzone and D-pad menu navigation use the browser Gamepad API. Hardware verification remains open. Clutch, brake and gas are available together. Automatic mode hides shift buttons on the race screen. There is no installed nitrous system in the catalog, so no fictitious NOS control or thrust is offered.

### A12 · Mix analog triggers, remapped keys and individual pointers with driving preferences

Local TypeScript and focused tests passed for src/game/application/input src/game/application/assist.test.ts src/game/application/settings.test.ts src/game/application/save. Integration and visual gates are recorded in the final matrix.

### A13 · Results and preferences

The primary results view has timing, checkpoint and telemetry tabs. A finished run records one bounded time slip, distance, quarter-mile PB and any actual match outcome. No new XP, unlock or credit settlement is inferred from provisional multipliers. Older settings default the new fields during parsing. English and Thai navigation, key labels, the original settings and profile Unicode support remain available. Some new controls, service messages and technical names are in English. Mobile layout samples cover profile and settings at the two smallest sizes. Existing engineering regression cases use the explicit test bench entry. Functional assertions remain in place.

### A13 · Show time slips, career records, accessibility and paged preferences

Local TypeScript and focused tests passed for src/game/domain/record.test.ts src/game/application/settings.test.ts src/game/application/profiles src/game/presentation. Integration and visual gates are recorded in the final matrix.

### A14 · Sound and transitions

Web Audio starts on a keyboard or pointer gesture. Original oscillators provide independent menu, engine, turbo, grip and race cues with separate music and effects gains. Tab hiding suspends audio. The scene loading state is indeterminate because the chunk and local save durations are unknown. Reduced motion bypasses transitions.

### A14 · Synthesize engine and interface audio and add scene loading recovery

Local TypeScript and focused tests passed for src/game/presentation/audio src/game/application/settings.test.ts. Integration and visual gates are recorded in the final matrix.

### A15 · Resource use

Stable registry keys and two bounded caches retain 18 recent static previews and two courses. Each lane owns its current chassis and a finite set of reusable wheel frames. Smoke is computed from a bounded number of native pixel draws. Phaser renders from the fixed-step snapshots independently of input sampling. Secondary race chrome samples at 10 Hz and publishes phase changes immediately. The browser test now checks the countdown and green exactly at tick 54, avoiding ambiguity from virtual 16 ms frames.

### A15 · Bound art caches and separate cockpit updates from input sampling

Local TypeScript and focused tests passed for src/game/presentation/art src/game/application/assist.test.ts src/game/application/clock.test.ts. Integration and visual gates are recorded in the final matrix.
