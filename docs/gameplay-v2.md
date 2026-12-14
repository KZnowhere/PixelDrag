# PixelDrag gameplay V2

The branch starts at d7c9444 on 14 December 2026. PR #9 merged the side elevations, six tracks and the original responsive cockpit. No other PR was open at inspection. The baseline passed lint, TypeScript and 594 Vitest cases in 67 files. The working branch is feat/pixeldrag-gameplay-overhaul-v2. Entries below record local progress in order. Milestones without an entry are pending.

## Evidence and limitations

The supplied reference archive contains 20 indexed links in 11 categories and no embedded pictures. The supplied screenshots directly show an external side view, a garage with component controls, two separated lanes, staging lamps, heat gauge and pedals. The index attributes workshop, livery, dyno, tuning and race views to Pixel Car Racer (PCR) and includes promotional and inventory views for Pixel X Racer (PXR). Attributions below describe those notes. They do not verify hidden mechanics, timing, costs, progression or player opinions. No third-party assets or executable files were imported. The competition rules and calibrations below are original PixelDrag design decisions.

The network proxy returned HTTP 403 on all eight requested pages, including after retry. Store release histories, reviews, footage and community recommendations remain unverified.

- [PCR on Android](https://play.google.com/store/apps/details?id=com.StudioFurukawa.PixelCarRacer) and [iOS](https://apps.apple.com/us/app/pixel-car-racer/id1068808996)
- [PXR on Android](https://play.google.com/store/apps/details?id=com.pixel.pixelxracer.pixelracer) and [iOS](https://apps.apple.com/us/app/pixel-x-racer-drag-racing/id6468572363)
- Community [driving](https://pixel-car-racer.fandom.com/wiki/How_to_play), [garage](https://pixel-car-racer.fandom.com/wiki/Garage), [parts](https://pixel-car-racer.fandom.com/wiki/Parts) and [walkthrough](https://gamefaqs.gamespot.com/iphone/193592-pixel-car-racer/faqs/73804)

## M01 · Competitive matrix and repository audit

| Feature | Reference | Baseline and status | Missing behavior or defect | Proposed change | Depends on | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| Navigation | Supplied waterfront and workshop | Partial. Six Next routes | Repeated navigation for testing | M02–03 garage hub | Session, Bay | Reach the selected build and a free run directly |
| Catalog | PCR vehicle notes | Partial. Eleven configurations | One silhouette per category, no index | M04 categories and benchmarks | Fitment and stepVehicle | Keep the original 11 cars and provide stable classes across displays |
| Inventory | PXR grid, PCR parts | Partial. Four slots | Incompatible previews can lose styling | M05 physical parts | Store and resolver | An install changes measured behavior, removal restores it |
| Conversions | PCR garage notes | Partial. Kits, torque split and mass | Cost lacks deltas | M06 comparison | Platform and configuration | Reject invalid fits before charging |
| Tuning | PCR ratio and graph notes | Partial. ECU, tires and final drive | One preset, no wheel output | M07 tuning and dyno | ECU and gearing | Gear changes affect simulation and preset reload |
| Assistance | Supplied pedal view | Partial. Manual or automatic | No manual mode with automatic clutch | M08 driving modes | Input aggregator | Shift a manual box without a third pedal |
| Burnout | PCR heat notes | Complete for axle slip, thermal grip, wear and cooling | Assistance needs compatible hardware and guidance | M09 heat feedback | Contact patch | Hot and cold tires lose grip, state survives staging |
| Timing | Supplied race view | Complete for both trees and three distances | Secondary analysis sparse | M10 telemetry | Timing and splits | Distinct RT, ET and total, reject early launches |
| Opponents | Both games, behavior unverified | Partial. Seven seeded levels with shared physics | No fixed campaign cars | M11 opponent policies | AI participant | Repeatable builds, no position overrides |
| Brackets | Original proposal | Missing | No fee or class locks | M12 cups | Index and match | Three wins decide an eight-car tournament |
| Career | Original proposal | Partial. Stats and PB only | No rival objectives | M13 rivals | Fixed AI | Unlock in order, permit rematch |
| Collection | Original proposal | Missing | No calendar progress | M14 challenges | Race records | One award per local period and goal |
| Economy | Both games, pricing unverified | Partial. Wallet and revision guards | Finish writes a slip with no payout | M15 settlement | Profile repository | Atomic, replay-safe award, free tests earn zero |
| Compatibility | Original requirement | Unverified on physical hardware | Emulation only | M16 regression | Production build | Preserve profiles and run portrait and landscape flows |

M01 findings are based on the source, supplied material and baseline tests. The external research limitation remains open.

## Existing vehicle classes

The dealer groups factory cars by category, drivetrain or class. The workshop calculates the current build separately. These are standing starts with automatic shifts, full throttle and the same prepared track at 60 physics steps per second. The first forward beam crossing is interpolated. These estimates exclude staging and driver reaction. A full pass with the same model can produce a different time.

| Class | Vehicle | Category | Drive | Index | Quarter mile, s |
| --- | --- | --- | --- | ---: | ---: |
| D · Stock | Vector Four | Sedan | FWD | 481 | 18.2 |
| D · Stock | Prototype AWD Diesel | Diesel truck | AWD | 489 | 18.3 |
| C · Street | Mesa Pickup | Pickup | RWD | 497 | 18.3 |
| C · Street | Prototype FWD | Hatchback | FWD | 506 | 17.7 |
| B · Street Modified | Iron Eight | Muscle | RWD | 581 | 16.4 |
| A · Performance | Foundry 68 | Classic | RWD | 621 | 15.4 |
| A · Performance | Prototype RWD | Coupe | RWD | 673 | 15.3 |
| S · Race Spec | Arc RS | Sports | RWD | 715 | 14.4 |
| R · Professional Drag | Flare GT | Supercar | RWD | 771 | 15.4 |
| R · Professional Drag | Apex R | Hypercar | AWD | 852 | 12.4 |
| X · Unlimited Drag | Rail Special | Drag | RWD | 926 | 14.0 |

Thresholds are 495, 535, 610, 680, 765 and 875. The index combines quarter and mile times, wheel power per tonne and driven tire grip. The half-mile estimate is displayed separately. A detuned configuration retains the class floor of its installed hardware. Mechanical changes rebuild the cache key. The cache holds up to 96 measurements.

## Milestones

### M02 · Connect the garage to race and workshop shortcuts

The garage Hub opens the dealer, parts, inventory, dyno, free test, Rookie race and profile destinations. All 11 navigation tests passed. The visual sweep is tracked in M16.

### M03 · Inspect the selected build and retain styling in part previews

Specs has installed and factory views. Switching to owned cars retains the current purchase. Eight workshop and selection cases passed.

### M04 · Classify the eleven existing cars by body, drivetrain and performance

Catalog expansion was deferred on request. D through X use an interpolated standing start at 60 Hz under fixed conditions, wheel power per tonne and compound grip. The faster of the applied and default tune sets the class floor. The garage shows three distance estimates and the dealer filters stock classes. Cached calculations are keyed by resolved mechanics. All 50 performance, catalog, fitment, assist and manifest tests passed.

### M05 · Resolve fitted parts and validate slot compatibility

35 items share purchase, fit, reserve, remove and resale rules. Components change geometry, load, torque curves, cooling, throttle response or drivetrain parameters through fitted(). Existing cosmetic tips remain visual. Launch hardware and nitrous inputs are integrated in M08–10. TypeScript and 54 targeted tests passed.

### M06 · Preview conversions and catch conflicting equipment before purchase

Compare shows new fittings, costs, weight distribution and efficiency from the installation resolver. A stock layout reselected in the UI carries zero labor. All nine quote and fitment tests passed.

### M07 · Tune individual gears and inspect crank and wheel output

Four independent slots store validated presets. Per-gear boost, shift point, ride height, traction and ratio edits reach the physical step. The interactive steady-state dyno samples the curve and calculates wheel and loss estimates from the fitted transmission and drive. Record pull retains a comparison until leaving the screen. TypeScript and 23 focused tests passed.

### M08 · Separate driving assistance from opponent level

Beginner keeps automatic shifts. Amateur applies clutch through each manual change. Expert starts with the assists off. Independent auxiliary sources use left Shift, left stick click or a captured touch. All 38 assist, binding, settings and pad tests passed.

### M09 · Add driven tire guidance and compatible brake holds

Heat labels read each driven axle using the contact model. RWD line lock holds the front during burnout. A converter build can load against the brake at the tree. Both use brake torque and release on input loss. The 76 targeted tests cover axle heating, hold release, cooling, preparation, staging and timing.

### M10 · Drive finite nitrous and explain the finished pass

Charge is gated by throttle, clutch, shift, RPM and installed gasoline hardware. The wet kit models 18 percent extra charge for 240 eligible ticks and adds 9 kg. Review uses measured shift events, wheelspin duration and limiter samples. All 116 targeted tests and TypeScript passed.

### M11 · Start deterministic fixed and class matched opponents

Invitations pick a valid catalog car before the first tick. Normal opponents retain difficulty budgets, archetypes and seed controls. The class option resolves the current build against the stock field. All 29 field, match and difficulty tests passed.

### M12 · Run eight-car knockout cups from the active build

Eleven rules inspect resolved hardware. A paid entry persists seven seeded rivals and the original mechanical configuration. CPU heats use calibration trials. Each result advances or ends the run and a forfeit records the loss. TypeScript and 67 tests passed. Prize settlement follows in M15.

### M13 · Challenge seven seeded career rivals and replay personal records

Career requires sequential wins on the professional strip. Each invitation checks the stock car, driver, distance and progression. The profile keeps best times within the last 1,000 passes. TypeScript and 24 tests passed, including locked opponents, rematches and the complete ladder.

### M14 · Rotate local challenges and unlock the existing Arc RS blueprint

Date and owned vehicles drive Goals. The daily distance rotates and three monthly wins qualify for a bonus. A one-time blueprint can grant the existing Arc RS while preserving the selected car. TypeScript and 12 tests passed including date rollover, double claims and monthly deduplication. M15 connects these rules to competitive finishes.

### M15 · Settle competitive runs with the profile wallet in one revision

Local profiles record a reward receipt, XP, reputation and career changes together. A separate repository command replays new finishes against the last committed balance. Ordinary imports still cannot alter the wallet. Solo and bench runs pay zero. Competitive victories pay 250 × √difficulty weight × distance (1, 1.5, 2), rounded once to keep top-tier wins below the price of a hypercar. Cup finals replace base pay with the posted prize. TypeScript and 78 tests passed including stale writes, forged amounts, replay, ladder wins and a full bracket.

## Calibration and persistence checks

For a controlled comparison, the three fixed courses use the same car across all seven difficulties. Each cell is median time in seconds from green to the finish over seeds 0, 42 and 2026. These are simulation results from the AI calibration suite. Faster opponents receive different driving policies, and there is no lane position adjustment.

| Course and stock car | Rookie | Easy | Normal | Hard | Expert | Pro | Legendary |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Professional quarter, Prototype FWD | 21.182 | 19.881 | 19.338 | 18.220 | 17.997 | 17.853 | 17.590 |
| Airport half, Prototype RWD | 28.583 | 26.964 | 23.737 | 23.283 | 22.893 | 22.563 | 22.281 |
| Desert mile, Prototype AWD Diesel | 53.890 | 51.653 | 49.749 | 48.310 | 47.260 | 46.335 | 45.748 |

A profile starts with 15,000 credits. A player with zero credits can race a stock car against Rookie for 250 credits on the quarter. In the browser playthrough, purchasing an Apex R left 1,700 credits. The first career win paid base plus a 500 credit bonus. Reloading preserved the wallet and a second win paid just 250. Another browser profile paid the 100 credit Stock Cup fee once, won its first round and resumed at the semifinal. Forfeiting released the configuration lock and retained the result. Domain tests replayed an entire bracket and all seven rival rematches, including duplicate and stale submissions.

One wallet receipt combines base, prize and challenge credits for each paying finish. The ordinary import and restore paths reject balance changes. Offline date rules use the local calendar and depend on the device clock. The existing storage limits still apply, including 2,000 ledger entries and 2 MiB per browser profile collection. A full wallet stops further transactions. Regular backups are recommended.

During a three-second pass in local headless Chromium 156, 180 animation frame intervals at each of 1280×720 and 390×844 averaged 16.67 ms, with 16.8 ms at the 95th percentile and none above 25 ms. This measures callback cadence on the test machine. Display presentation and hardware input latency were not measured. Emulated viewports do not establish physical device performance.

### Scope and limitations

- The original eleven vehicle definitions and art remain in use. All seven classes are represented. The estimated times are game calibration values.
- The current thermal model, slip, tire wear and brake controls act within a run. Persistent component damage, a maintenance economy and a separate condition mode remain optional future work.
- The local progression rules assume valid gameplay. Local clocks, imports and files have no server verification.
- The eight research pages could not be fetched. The competitive comparison is limited to the supplied material. Mobile checks used Chromium emulation. Physical devices, WebKit and Firefox were not verified.

### M16 · Full gameplay calibration and regression

The production build compiled all nine static pages with Node 22.24.0. TypeScript and ESLint passed. Next reported that its optional ESLint plugin was absent.

| Verification | Result |
| --- | --- |
| Vitest | 671 tests across 77 files passed |
| Playwright desktop and emulated mobile Chromium | 41 tests passed |
| Playwright visual comparison | Seven tests passed with 100 screenshots and a 22-size layout sweep |
| Frame-rate check | Equivalent time slips, splits, reaction, elapsed time and trap speed at 30 and 60 FPS |
| Catalog retention | The vehicle definitions and art are identical to d7c9444 |

The regression checks cover the eleven-car filter, drive and class eligibility, post-race review, career payout after reload, a paid quarter-final followed by a saved semifinal and equipment access after forfeit. The profile concurrency test first checks that the other tab has observed the expected revision before attempting a duplicate reward. A separate test still requires a stale write to fail.

The smallest portrait telemetry chart fits 320×568, and the results tabs stay on one line. The race screenshot now targets a measured elapsed-time window at 1.93 seconds. Comparison thresholds are unchanged. The phone gallery and complete pass also passed three consecutive reruns.

To reproduce, use Node 22 and run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. With Chromium installed and `CHROMIUM_PATH` set if needed, run `npm run test:e2e -- --project='*chromium' --workers=2` and `npm run test:visual -- --fully-parallel`. Both Playwright commands can serve the production build locally.
