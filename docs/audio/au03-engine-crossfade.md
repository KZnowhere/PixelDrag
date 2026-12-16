# AU03 — RPM-based Engine Sound & Load Crossfade

## Implementation

Three derived real recorded diesel PCM16 mono WAV loops (16 kHz, 47,642 bytes total) are now tracked in public/assets/audio/kd30-t/v2/. This resolves the AU01/AU02 binary transfer blocker: split into 1,200-byte pieces, verified each piece length, reassembled base64 in the connector, created Git blobs, checked Git blob SHA against the original generated file, then fetched the committed branch in the sandbox and verified all three SHA-256 hashes. No external streaming, no raw preview files in public, no old release manifest/hash changes.

| Clip | Donor | Estimated anchor | Source time window | Duration |
| --- | --- | ---: | --- | ---: |
| kd30_idle_740 | Hilux 379914 | 739 RPM | 24.150–24.759 s | 0.528 s |
| kd30_mid_1840 | BlueHDi 827860 | 1837 RPM | 10.500–11.023 s | 0.474 s |
| kd30_high_2700 | Hilux 379914 | 2687 RPM | 49.360–49.885 s | 0.480 s |

AU01 pinned CC0 sources were reacquired and verified. FFmpeg decoded mono at 24 kHz. Normalized autocorrelation (0.6 s segment, 0.5 s hop, 150–1000 samples lag, prefer shortest near strongest local peak) and 0.18 s spot windows estimated periodicity; RPM = firing frequency × 30 assuming four-cylinder four-stroke firing order. Hilux idle windows around 24 s and 30 s approximately 735–752 RPM; sustained Hilux around 49–51 s approximately 2628–2769 RPM. BlueHDi mid windows around 10.5–11.0 s approximately 1827–1865 RPM; some adjacent windows had octave ambiguity. These are approximate acoustic anchors, not ECU measurements. The 35 s high-frequency Hilux candidate was rejected due uncertain source context/low level. Integer-period window lengths, cosine overlap using tail continuation, DC removal, RMS normalization and peak cap, FFmpeg resample to 16 kHz; details, source URLs, hashes, and edit parameters in au03-loop-provenance.json. Reproducible preparation script verifies output hash; never executed by runtime/build. Original WAV masters unavailable; MP3 previews were used as source. No human auditory review or exact 4JJ3 recording; mixed donor timbres and limited bandwidth remain limitations. Technical review permits provisional development playback in draft only; not final acoustic approval.

engineAudio.ts and engineLoops.json validate approved engine-role assets and estimated anchors. Choose adjacent RPM anchors, adjust playback rate using actual simulation RPM, interpolate linear weights and equal-power gain, ramp gain/pitch/filter rather than restart each tick. Rate confidence fades toward synthesis outside .5–1.85×; partial or missing samples preserve complementary synthesized combustion/exhaust. 4500 RPM is extrapolated from 2687, not a recording at 4500. Some intermediate RPM have incomplete coverage due sparse anchors. Load proxy = .7 × clamped torque/rated torque + .3 × throttle; unknown-load donor clips receive 1900–8000 Hz low-pass and gain response, not invented loaded recordings. The planner supports two independently calibrated loaded/unloaded banks if added later. Current anchors explicitly unknown load. No claim of measured load crossfade. Sample player supports smoothed rate/gain and per-voice optional lowpass, readiness-driven fallback, capped concurrent voices, fade retirement and stale promise rejection; reset/suspend/unmount stop loops. Only KD30-T engine ID uses sample combustion; turbo, transmission, tire, UI and other engine synthesis retained. No physics, save, economy, visual or part changes.

## Executed verification

Node 22.24.0 Vercel Sandbox:
- All 4 original source preview downloads verified, all 3 derived WAV files tracked and checkout hashes matched.
- Reproduction with @ffmpeg-installer/linux-x64 4.1.0: 3/3 regenerated exact bytes.
- Corrected checkout 43b25e4: ESLint PASS, TypeScript PASS, 35/35 targeted tests (9 AU03, 19 AU02, 2 original audio, 5 release), exit 0. Fixed one unused script import after initial lint; no production behavior change.
- Next production build of 073c55d (same runtime and binary assets as corrected head) produced successful compilation, all 10 static pages, complete route summary and .next/BUILD_ID; connector did not provide final process exit code before sandbox stopped. Do not claim an independently captured final exit status.
- Actual Chromium headless smoke using committed scripts/test-kd300-audio-browser.mjs at 7ff4eda: exit 0. Gesture unlocked AudioContext, same-origin asset cache SHA verification and decode 3/3; browser resampled to 44100 Hz mono. Live sample scheduler/mixer signal at 750 RPM (coverage .990, RMS .0211), 1837 (1, .0211), 2687 (1, .0282), 4500 (1, .0211). Active sample voices after reset = 0. These are graph measurements on an isolated browser harness with actual modules, not a full gameplay E2E or physical-speaker/listening test.
- No full Vitest/E2E/visual suite or mobile WebKit/physical device listening performed. No claim that sound matches an actual 4JJ3 under load. Sandbox stopped; no background tasks.

## Handoff

AU04: implement boost-/airflow-responsive turbo audio, preferably verified isolated CC0 or licensed recordings, without including speech/foreign combustion from Ford sample or unconditional flutter. AU08 requires listening approval, fidelity/loop review, full browser and regression gates before branch preview. Draft PR #20 remains open, vercel.json branch deployment disabled, [skip ci]; no GitHub Actions dispatched, no merge, no Preview or production deployment.
