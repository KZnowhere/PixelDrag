# PixelDrag

2D orthographic side-view drag racing. Gameplay first, production graphics later.

## Development
Requires Node.js 22 and npm.
```sh
npm install
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```
Open http://localhost:3000 to view the main menu, then select Play for the placeholder scene and runtime diagnostics. No external assets or backend required.

## Roadmap
Phase 01: F01 project architecture, F02 state and clock, F03 navigation, F04 input, F05 profile, F06 persistence, F07 settings, F08 integration testing. See [architecture](docs/architecture.md).

## Browser regression (F08)
Run `npm run build`, `npx playwright install chromium webkit`, then `npm run test:e2e`. Tests launch the production build and use isolated browser contexts, including emulated mobile devices. On Linux CI use `npx playwright install --with-deps chromium webkit`.
