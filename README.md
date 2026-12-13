# PixelDrag

2D orthographic side-view drag racing. Gameplay first, production graphics later.

## Development
Requires Node.js 22 and npm.
```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```
Open http://localhost:3000 to view the main menu, then select Play for the placeholder scene and runtime diagnostics. No external assets or backend required.

## Roadmap
P01 and P02 are merged. P03 Physics and Traction is CI-verified on the P03.1 integration branch (Draft PR #4), not yet merged to main. Next: P04 Burnout and Launch after the integration gate.

- [Development status](docs/development-status.md)
- [Master-aligned P01–P16 roadmap](docs/development-roadmap.md)
- [Architecture and historical design notes](docs/architecture.md)
- [Physics audit](docs/physics-architecture-audit.md)
- [Simulation clock policy](docs/simulation-clock-policy.md)
- [Integration regression evidence](docs/integration-regression.md)

The integrated preview uses a shared 60 Hz simulation with bounded physics substeps. The current save provider is IndexedDB v2 (one local profile); LocalStorage multi-profile migration is planned for P06.1. No backend, final pixel art or race rewards yet.

## Browser regression (F08)
Run `npm run build`, `npx playwright install chromium webkit`, then `npm run test:e2e`. Tests launch the production build and use isolated browser contexts, including emulated mobile devices. On Linux CI use `npx playwright install --with-deps chromium webkit`.
