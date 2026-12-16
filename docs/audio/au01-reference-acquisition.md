# AU01 — Audio Reference & Licensed Asset Acquisition

Base: c0748f434d01dedae8ad40977728156f8e5bea69 (main, merged PR #19 modular body parts). This phase is independent of cosmetic appearance. No game playback, physics, economy, release manifest or existing hashed audio assets are modified.

## Current audio audit

A full checkout lists no tracked WAV/MP3/OGG/FLAC/OPUS files. src/game/presentation/audio/audio.ts uses motorTone/dieselPulse and synthesized oscillator voices for combustion, knock, exhaust, turbo, tire and transient cues. GameSound.tsx lazily creates AudioContext after a gesture, suspends when hidden and disposes its bank/context. SettingsPanel.tsx has a separate tone check. Existing public/assets/vehicles/diesel-truck/kairo-d300-ec-2026/kd30-t.json describes four cylinders, 450 Nm and synthesized pulse metadata. The original release/audio.json explicitly records no samples. Preserve those immutable release records; AU02 must integrate a versioned audio registry without silently rewriting them.

## Reference target

KD30-T is fictional. Use Isuzu 4JJ3 3.0 inline-four turbodiesel as the acoustic target, not a claimed recording of the actual engine. Manufacturer technical reference and 4JJ3 exhaust comparison are in au01-sources.json. Reference-only videos must not be ripped or bundled. Four-stroke firing fundamental = RPM × 4 / 120; e.g. 800 RPM ≈ 26.7 Hz, 3600 RPM = 120 Hz. Match the existing simulated idle/redline and actual gear/load/boost state; reference source RPM labels are not measured ground truth.

## Licensed acquisition

Four Freesound author pages and their exact CC0 1.0 labels were checked in the browser search and in a fresh sandbox HTTP 200 response. The published HQ MP3 preview URLs were extracted from those pages, not guessed. All four complete public previews were downloaded into /tmp/au01-audio and verified for byte counts, SHA-256 and MP3 sync bytes. The Hilux initial transfer timed out; retry completed. Original WAVs require the normal site login; no credentials supplied, no access-control bypass. These are lossy preview transcodes, not original WAVs or production-ready loops.

See au01-sources.json for author, original sound page, exact preview URL, pinned checksum, role and limitations. Total downloaded: 3,069,910 bytes. Hilux is the leading provisional combustion candidate; BlueHDi is a secondary held-RPM candidate; modified F350 is turbo reference/isolation candidate only; Maxima is tire-only candidate. Prior bike tire sound 774264 is excluded. No AI training or speech inclusion. No claim of listening quality, clean isolation or RPM calibration.

Binary transfer from sandbox to GitHub returned a truncated base64 response even on the smallest file; do not commit truncated audio. Instead commit a reproducible, explicit acquisition script with the verified URLs and checksums. The downloaded temporary bytes are not tracked in GitHub. No runtime depends on network access to Freesound. Running the script on a developer machine reacquires the same pinned bytes; changed sources fail closed for review.

```sh
node scripts/acquire-kd300-audio.mjs --dir /path/to/audio-staging
node scripts/acquire-kd300-audio.mjs --dir /path/to/audio-staging --verify-only
```

Default staging is OS temp, outside public assets. Original WAVs may be acquired separately through authorized site login and must receive new checksums/source evidence.

## AU02–AU08 handoff

- AU02: licensed asset registry, decode locally hosted approved assets, no external streaming, bounded cache, gesture unlock, suspend/dispose, fallback oscillator. No source preview is approved for release yet.
- AU03: listen to all candidates, inspect waveform/spectrogram, identify stable windows, reject dialogue/noise, calibrate actual RPM anchors from firing orders and measured evidence. Prepare phase-compatible loop boundaries and load/no-load layers; do not invent a recorded 4500 RPM sample.
- AU04: turbo audio must track actual boost/airflow and throttle transients; isolate suitable source or obtain a separate recording. No unconditional blow-off or flutter.
- AU05: mechanical exhaust and transmission metadata, not cosmetic body panels; separate outlet audio placement from power effects.
- AU06: tire slip and burnout from actual slip/grip; no gasoline engine bleed.
- AU07: preserve settings, AI mixing, scene lifecycle, no physics or save changes.
- AU08: actual desktop/mobile browser decode/playback, user listening review and profiling, full regression, final preview only when gate passes.

Missing for final fidelity: authorized original 4JJ3 recordings (near engine, intake/turbo, exhaust), measured steady RPM anchors under multiple loads, startup/shutdown, gear/limiter, clean tire recordings. Suggested recording protocol on controlled dyno/private facility: engineer-approved safe RPM limits, synchronized RPM/load logs, 48kHz 24-bit WAV, fixed mic positions, separate channels and room noise, documented ownership and public redistribution consent. Do not record unsafe road racing.

AU01 source audit and preview acquisition verified; production-quality acquisition and binary integration remain open. No GitHub Actions, no intermediate Vercel preview, no automatic merge or production deploy.
