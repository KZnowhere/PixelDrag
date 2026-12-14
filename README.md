# PixelDrag

A side-view pixel-art racer with a 60 Hz simulation, single-player time trials and local AI opponents.

![PixelDrag waterfront menu](e2e/art-baselines/desktop-menu.png)

## Quick start

Choose **Race** for a stock time trial. Use **Rival** to select an opponent and **Drive** to choose the tree and assists. The default assists stage the car and shift automatically. Skip burnout or warm the tires with the throttle, release it, then choose **Finish** and **Stage**. Once both lanes are ready, select **Start tree**. Hold the throttle when the light turns green. Pausing an active timed attempt ends it.

- **Keyboard** uses W for throttle, S for brake, Space for clutch, E/Q for upshift and downshift, and L for launch control while staging if L is free. Escape stops a timed attempt. The arrow keys move between menu tiles.
- **Touch** supports simultaneous pedals and shifts. Adjust sides, spacing, visibility, vibration and scale under Settings.
- **Standard gamepad** uses RT/LT for throttle and brake, X for clutch, RB/LB for gear changes, Y for launch control and Start for pause. Use the D-pad, A and B in menus. A mirrored mapping is available.

Create a local profile to buy and modify cars. **Garage** previews every stock car. **Build** quotes installed conversions and **Style** previews cosmetics. Install purchased parts in **Inventory**. Use **Tune** to compare the current and proposed power curves. Local data stays in this browser. Export a backup in Settings before clearing storage.

## Development

Use Node.js 22 and npm to start the development server.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 for the waterfront. The menu also provides an optional Test bench for free driving, engineering diagnostics and manual staging.

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` with the development server stopped.

## Roadmap

This branch builds on the LocalStorage profile and wallet integration in PR #8. The visual overhaul is under local review.

- [Art, controls, verification and limitations](docs/visual-overhaul.md)
- [Development status](docs/development-status.md)
- [Master-aligned P01–P16 roadmap](docs/development-roadmap.md)
- [Architecture and historical design notes](docs/architecture.md)
- [Physics audit](docs/physics-architecture-audit.md)
- [Simulation clock policy](docs/simulation-clock-policy.md)
- [Integration regression evidence](docs/integration-regression.md)

Profiles use LocalStorage. Legacy IndexedDB saves are migrated while preserving the original source. Race results update local time slips and records. Prize and XP settlement are still pending.

## Browser regression

Run `npm run build`, `npx playwright install chromium webkit`, then `npm run test:e2e`. Tests launch the production build and use isolated browser contexts, including emulated mobile devices. On Linux CI use `npx playwright install --with-deps chromium webkit`.

Run `npm run test:visual` after the build to compare against the Chromium screenshots. Set `CHROMIUM_PATH` for a local Chromium executable and `VISUAL_URL` to target an already-running build. See [verification notes](docs/visual-overhaul.md) before intentionally updating baselines.
