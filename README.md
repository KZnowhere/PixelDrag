# PixelDrag

A side-view pixel-art racer with a 60 Hz simulation, time trials, seeded AI, a seven-rival career and eleven knockout cups.

![Kairo D300 in the PixelDrag dealership](docs/kairo-d300-showroom.png)

## Quick start

Create a profile, open **Dealership → Diesel Pickup**, and buy the [Kairo D300 Extended Cab 3.0T](docs/kairo-d300.md) for 12,500 credits. Choose **Owned · Drive** and **Race** for a stock time trial. Use **Rival** to select an opponent and **Drive** to choose the tree and assists. The default assists stage the car and shift automatically. Skip burnout or warm the tires with the throttle, release it, then choose **Finish** and **Stage**. Once both lanes are ready, select **Start tree**. Hold the throttle when the light turns green. Pausing an active timed attempt ends it.

- **Keyboard** uses W for throttle, S for brake, Space for clutch, E/Q for upshift and downshift, and L for launch control while staging if L is free. Escape stops a timed attempt. Hold Left Shift for equipped launch hardware or nitrous. The arrow keys move between menu tiles.
- **Touch** supports simultaneous pedals and shifts. Adjust sides, spacing, visibility, vibration and scale under Settings.
- **Standard gamepad** uses RT/LT for throttle and brake, X for clutch, RB/LB for gear changes, Y for launch control and Start for pause. Press the left stick for equipped launch hardware or nitrous. Use the D-pad, A and B in menus. A mirrored mapping is available.

Every D300 is sold in Factory Stock configuration. Build your own car using **Garage → Performance** for engine, transmission and drivetrain conversions, **Appearance** for visual customization, **Shop → Performance** and **Cosmetics** for individual parts, and **Inventory** to install owned equipment. **Tune** compares current and proposed power curves; personal tuning presets remain available. Previously modified cars retain their installed parts and calibration. Local data stays in this browser. Export a backup in Settings before clearing storage.

Open **Garage → Hub** for the dealer, parts, dyno, practice, quick races and events. **Dealership → Category** filters available vehicles by body category, drive or stock performance class. The eleven prototype vehicles stay in the archive for existing owners. **Garage → Specs → Class** shows the current build and its three estimated times. A high class does not guarantee a win.

- **Career** opens the next rival. Win in order to unlock a new opponent. Rematches keep the same opponent and seed.
- **Events → Cups** checks the selected car before charging the fee. Win three rounds for the prize. The build stays locked until elimination, victory or forfeit. Return to the garage to resume.
- **Events → Goals** shows the daily distance and monthly win target. Archived blueprint entitlements remain in your save until the corresponding vehicle becomes available.
- **Review** uses the recorded run to identify possible shifts, grip and launch improvements. **Test run** and solo passes are free and pay no credits.

## Development

Use Node.js 22 and npm to start the development server.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 to open the game. The menu also provides an optional Test bench for free driving, engineering diagnostics and manual staging.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` with the development server stopped.

## Roadmap

This branch builds on the LocalStorage wallet from PR #8 and the visual overhaul from PR #9.

- [Gameplay V2, class table and calibration](docs/gameplay-v2.md)

- [Art, controls, verification and limitations](docs/visual-overhaul.md)
- [Development status](docs/development-status.md)
- [Master-aligned P01–P16 roadmap](docs/development-roadmap.md)
- [Architecture and historical design notes](docs/architecture.md)
- [Physics audit](docs/physics-architecture-audit.md)
- [Simulation clock policy](docs/simulation-clock-policy.md)
- [Integration regression evidence](docs/integration-regression.md)

Profiles use LocalStorage. Legacy IndexedDB saves are migrated while preserving the original source. Race results update time slips and records. Competitive results include XP and any earned credits in the same revision. Local clocks and save files are under player control.

## Browser regression

Run `npm run build`, `npx playwright install chromium webkit`, then `npm run test:e2e`. Tests launch the production build and use isolated browser contexts, including emulated mobile devices. On Linux CI use `npx playwright install --with-deps chromium webkit`.

Run `npm run test:visual` after the build to compare against the Chromium screenshots. Set `CHROMIUM_PATH` for a local Chromium executable and `VISUAL_URL` to target an already-running build. See [verification notes](docs/visual-overhaul.md) before intentionally updating baselines.
