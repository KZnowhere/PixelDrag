# KD30-T sampled audio V2

This directory is reserved for **approved, edited, same-origin audio assets**. AU01 raw reference recordings are not production loops and are deliberately not copied here. Runtime never fetches from Freesound or another external source.

The runtime allowlist lives in src/game/presentation/audio/sampleManifest.json. A future approved clip must have a stable ID, supported role, source ID/author, CC0 license, exact byte size/SHA-256 and explicit review note. Keep the original license and edit/measurement provenance in docs/audio. Do not alter existing vehicle release hashes just to add samples.

Reacquire the raw candidates outside public using `node scripts/acquire-kd300-audio.mjs --dir /path/to/audio-staging`. AU03 must audition, calibrate, isolate, edit and validate them before adding production entries. Do not copy the full unedited recordings as loops.
