# I04 — Integration regression verification

Date: 2026-12-13. Repository kzabCde/PixelDrag; PR #4 fix/physics-foundation-integration -> main (Draft).

## Executed evidence
Verified completed GitHub Actions run [49081761564](https://github.com/kzabCde/PixelDrag/actions/runs/49081761564), job 150978144961, commit 6c3fbc13378b387965ca0e5b36be151b1008faf0. Node 22 clean npm ci, lint, typecheck, Vitest, production build, Playwright browser install and full E2E all succeeded. Reports uploaded.

| Check | Result |
| --- | --- |
| Vitest | 165 passed / 25 files |
| Playwright desktop Chromium | 13 passed |
| Playwright mobile Chromium | 2 passed |
| Playwright mobile WebKit | 1 passed, 1 intentional skip (CDP touch injection Chromium-only) |
| Total browser | 16 passed, 1 skipped, 0 failed |
| I03 clock tests | 7 passed (included in 165) |

Coverage: navigation/canvas lifecycle, keyboard and mobile touch cancellation, profile/settings persistence, actual IndexedDB migration, backup/import/recovery, concurrent tabs, storage denial, pause/focus/audio smoke, vehicle selection, catalog/fitment, throttle and launch, engine, drivetrain, suspension, tire and longitudinal dynamics. Clock tests cover retained backlog, bounded work, fixed-input state equivalence, interruption and reset/restore. This is existing executed regression, not additional invented tests.

## Gate and limitations
- Main remains 93145453; tested integration head ahead 12, behind 0, 29 files relative to main at review.
- No failed tests. Non-failing dependency/action deprecation warnings (punycode, url.parse, Node 20-targeted Actions v4 forced onto Node 24) remain; schedule maintenance review, no dependency changes in integration docs.
- Physical Android/iOS touch, measured FPS, audible audio, long-session heap and real-world physics calibration are not verified.
- I02 findings on backdrive, shift disposition, aggregate axle model, stock configuration, race eligibility and persistence are tracked in the audit and roadmap; they are not fixed by passing CI.
- I05 is documentation-only; require latest-head CI after documentation commit and review before main merge. No P04, deployment or merge in this task.
