# FR08 — Full Regression Testing & Vercel Preview

Status: **partial verification; preview gate remains closed**.

## Execution evidence

The local container still could not resolve github.com. A separate non-persistent Vercel Sandbox (Node 22.24.0, 2 vCPU, 4 GB) cloned the branch at 04108ff, installed locked dependencies with npm ci, and later fetched the exact corrected commit f807aba8a28217a6d66ead1479b5bcf6409f7f1a. No GitHub Actions or site deployment was invoked. The sandbox was stopped at the end of the bounded validation session; no tests are running in the background.

Initial lint passed. Typecheck identified five assignment errors across factoryOnlyCompetition.test.ts and historicalLoadouts.testSupport.ts. First full Vitest run: 865 passed, one failed (119 files, 118 passed). The failing legacy-service test reached the insufficient-credits guard before the intended inventory guard. Commit f807aba fixes two fixture variable annotations and uses an affordable new-service amount in that negative test; it does not change production economy, mechanics, saves or assets. Targeted retest: 18/18 passed.

## Final confirmed checks at f807aba

- npm run lint: passed.
- npm run typecheck: passed.
- npm test: 119/119 files, 866/866 tests passed (133.17 s).
- npm run build: exit 0; release-validation prebuild and Next.js production build passed; local production server returned HTTP 200. Existing Next.js ESLint plugin warning is informational, not a build failure.
- Prototype cleanup: 1/1; catalog smoke: 18/18 on initial head; the only subsequent changes are the three test fixture corrections.
- Full checkout git grep over .ts/.tsx/.mjs excluding test files: zero references to kairoBuilds, planKairoBuild, ReferenceBuilds. Historical released mechanical.json retains a reference to the old test filename as historical release evidence; do not alter hashed release evidence without reauthorization.
- Catalog Playwright: 57 scheduled, 9 passed in the initial run before stop, 2 teardown errors (ENOENT trace files). Both teardown cases passed when rerun with a separate output directory, along with the new FR04 stock-only dealership/owned appearance test: 3/3 observed passed. The initial catalog and visual runs shared the default output directory; this was a validation orchestration flaw, not established product failure. 12 distinct catalog cases were observed passing across the runs; remaining cases unverified.
- Gameplay Playwright: 49 scheduled, 7 observed passed before stop, including RWD/AWD burnout, conversion and persisted tuning, gamepad and individual purchase/sale, factory dealer catalog. Remaining cases unverified.
- Visual Playwright: 7 scheduled, no completed check confirmed before stop. No snapshot baselines updated.

Browser suites were not completed within the bounded session. Do not treat partial passing cases as a full browser/visual pass or assume the unrun cases fail. The next run should use isolated output directories and fewer concurrent workers, or run sequentially. Exact remaining gate: clean full catalog, gameplay and visual suites on the corrected source, review any changed screenshots, then branch-only preview. No merge or production promotion.

## Reproduction

From a clean checkout using Node 22:

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm run lint
npm run typecheck
npm run test:prototype:cleanup
npm run test:catalog:smoke
npm test
npm run build
npm run test:e2e:catalog
npm run test:e2e:gameplay
npm run test:visual
```

Run the browser suites sequentially or give each a distinct --output directory. Do not enable the branch's vercel.json deploymentEnabled entry until all release gates pass. Retain Draft PR #18 and all existing production settings.

## Merged-tree follow-up

The [KB01 audit](../kd300-modular-body/progress.md) closed the remaining browser verification on 7235c2d with isolated Playwright outputs. It records the reviewed UI snapshot changes, WebKit wall-clock correction, rerun results and protocol-specific skips. Deployment remains reserved for KB08 on the new feature branch.
