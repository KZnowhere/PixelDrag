# AU08 — Full Audio Regression & Final Preview

## Scope and fixes

AU07 added nine independent effect sliders with default 100% for legacy saves, master × effects × layer semantics, independent music, Thai/English controls and reset. Audio-only settings do not change mechanical configuration, physics, rewards, progression, or save schema V2. AU08 explicitly labels the three master/category range inputs for accessibility, adds mobile settings E2E coverage, and fixes canonical settings serialization order. The initial full Vitest run found two save-manager failures (redundant writes caused by differing property order between defaults and parsed settings). The fix makes those fingerprints identical without weakening validation or suppressing tests; a new test guards this.

## Executed verification

Exact runtime checkout d2443360475433f7f3d9fc2f20dd62ade4a5cf69 in Node 22 Vercel sandbox:
- Initial full suite: 949/951 passed, 126/127 files. Two save-manager failures fixed.
- Corrected targeted save-manager + AU07: 35/35.
- ESLint and TypeScript passed.
- Full Vitest: 952/952 tests, 127/127 files; FINAL_UNIT_PASS after sequential set -e checks.
- Production build compiled, generated 10/10 static pages, completed route summary. Successful build followed by actual local Next start and browser tests.
- All four isolated real Chromium audio harnesses ran in sequence: engine samples decoded, active voices after stop 0; turbo idle RMS 0; drivetrain reset and tire runoff cleanup passed. Three committed WAV SHA-256 hashes unchanged and matched manifest. These are automated digital signal/graph tests, not subjective fidelity approval.
- Actual application Audio Settings E2E: desktop Chromium, emulated mobile Chromium and WebKit, 3/3 passed. Adjusting engine and turbo, master level, selected test tone, reload and independent reset; mobile checks horizontal viewport fit.
- Existing desktop foundation E2E: 2/2 passed, profile/settings/remapped controls across reload, pause-on-blur and audio preview smoke.
- Full gameplay/visual E2E matrices, actual mobile hardware, human listening, acoustic calibration and isolated recorded turbo/exhaust/gear/tire material are not verified. No claim of exact 4JJ3 sound. The three donor engine loops remain provisional. The settings test tone is not a vehicle sample.

## Preview and acceptance

Technical audio regression checks above pass. QA Preview may be created once from this branch; keep branch automatic deployment disabled to prevent duplicate previews and use explicit non-production Git deployment. No GitHub Actions dispatch, automatic merge or production deploy. PR remains Draft until user listening and any outstanding acceptance checks. The preview is intended for QA, not production approval. No change to existing production aliases or project-wide settings.
