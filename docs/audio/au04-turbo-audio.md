# AU04 — Dynamic Turbo & Boost Audio

Implemented a presentation-only turbo model in turboAudio.ts, driven by fitted engine induction, simulated gauge boost, RPM, throttle, displacement and VE. Factory VGT (125 kPa), quick vane (205 kPa), race turbo (335 kPa), compound (500 kPa) are existing game specifications, not changed by AU04. Twin/sequential and supercharged configurations also have bounded design profiles; naturally aspirated remains silent. No changes to physics, ECU, part catalog, save data, AU03 WAV assets or economy.

The primary and optional secondary tonal stages and seeded band-pass noise are generated with Web Audio. Frequencies and gains are artistic targets, not measured turbo shaft speeds. Charge-volume airflow is an estimate, not a sensor. Compound and other multi-stage profiles have two tonal components; the underlying simulation supplies aggregate pressure only. Actual pressure decay and low throttle shape a soft air tail. Removed the unconditional throttle-lift chord; no claimed BOV or compressor surge model. No boost produces no sound. A lazy audio graph is reused while running and stopped/disconnected on pause, hardware change, suspension or disposal.

## Source review and limitations

AU01 Ford F350 source 443319 is mixed combustion and turbo, with reported speech; do not use it as isolated KD30-T turbo. Additional CC0 references reviewed: https://freesound.org/people/DAVESTALKER/sounds/443322/ (modified Ford diesel drive-by) and https://freesound.org/people/EwanPenman11/sounds/659544/ (mixed supercar drive-by/blow-off). Neither establishes a clean isolated diesel turbo loop. No new third-party recording was acquired, isolated or added in AU04. Original procedural synthesis chosen instead of unverified contaminated recordings. Final acoustic listening and isolated licensed turbo recording acquisition remain outstanding.

## Executed verification

Sandbox Node 22: initial typecheck failed on circular mock inference, fixed in ba79a00. Corrected checkout lint, typecheck, 44/44 targeted tests (9 AU04, 9 AU03, 19 AU02, 2 original, 5 release) passed exit 0. The additional browser smoke script passed ESLint at e3ca189. Chromium actual Web Audio harness exit 0, at 3000 RPM, 80% rated boost, throttle .8, level 1:
- Factory 100000 Pa, primary 1793.94 Hz, RMS .00740.
- Quick vane 164000 Pa, primary 2173.85 Hz, RMS .01282.
- Race 268000 Pa, primary 2108.06 Hz, RMS .02063.
- Compound 400000 Pa, primary 2062.38 Hz and secondary 3341.05 Hz, RMS .02371.
All reset checks passed, no-boost idle RMS 0. These are isolated graph measurements, not full game E2E or human listening. Run scripts/test-kd300-turbo-browser.mjs to reproduce. Build at ba79a00 with unchanged production code produced successful compilation, 10/10 static pages, complete route summary and BUILD_ID; final process exit status not captured. Full unit/E2E/visual and physical listening remain for AU08.

Draft PR #20 stays open; branch preview disabled through AU07. No manual GitHub Actions, merge or production deployment. Next AU05: mechanical exhaust and transmission audio.
