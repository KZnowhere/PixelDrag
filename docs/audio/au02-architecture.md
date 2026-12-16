# AU02 — Audio Asset Registry & Web Audio Architecture

## Implementation

The existing GameSound gesture-unlocked AudioContext now owns one shared mixer, approved asset registry, decoded buffer cache and sample player. The original synthesized bank remains the active combustion/turbo/exhaust/tire implementation; no raw reference file is automatically audible. Existing music and effects volume products (master × category) and mute semantics are retained. Individual mixer layers: engine, turbo, exhaust, transmission, tires, road, brake, UI, effects; music has its own bus. No new player settings, mechanics, save schema or existing hashed vehicle release asset changes.

- audioAssets.ts + sampleManifest.json: immutable validated allowlist, unique stable IDs and local /assets/audio/kd30-t/v2/ paths, pinned byte length and SHA-256, CC0 source ID/author and explicit review fields. AU01 raw candidates are not approved playback assets. The initial approved list is intentionally empty.
- audioBufferCache.ts: per-context deduplicated fetch/decode, same-origin only (redirects rejected), bounded streaming read, SHA-256 verification before decode, null fallback, failure retry cooldown, abort and late-result protection on disposal. Default 12 entries / 24 MiB decoded cache, 3 concurrent loads, 8 MiB encoded and decoded limits per asset, 60 s maximum decoded duration, stereo or mono. Active voices can retain decoded buffers after eviction; cache budget is not a total-process memory guarantee.
- audioMixer.ts: independent role buses beneath effects and music/master gain controls.
- samplePlayer.ts: validated gain/rate/loop range, one-shot or loop voice, maximum 12 simultaneous active/starting voices, stopAll invalidates pending starts, disposal stops/disconnects voices and clears cache. Future AU03+ code must explicitly schedule approved clips and crossfade synthesis rather than doubling combustion.
- audio.ts and GameSound.tsx: integrate lifecycle, stop transient and sustained oscillators, unsubscribe/disconnect on unmount, abort pending sample playback on hide or stop, close failed contexts. Existing state-driven synthetic cues are retained.
- public/assets/audio/kd30-t/v2/README.md: reserved location, not evidence of binary assets.

## Acquisition handoff and limitations

Sandbox Node 22.24.0 downloaded all four original pinned AU01 HQ MP3 previews by running the actual committed acquisition script. All byte counts / SHA-256 hashes matched (3,069,910 bytes); --verify-only passed and a corrupt staged file was rejected. This resolves AU01's unverified script execution. A non-mutating git push --dry-run to the authorized branch failed because sandbox Git has no configured GitHub credentials. Prior sandbox file transfer truncated base64. No credentials were requested or exported; no truncated or unreviewed binary committed. Temporary downloads are not persistent and must be reacquired with the explicit script when preparing edited clips. No runtime third-party requests. No exact 4JJ3 originals, RPM-calibrated loops, speech/tire isolation or acoustic approval claimed.

## Verification

Node 22 sandbox checkout of d39bca: TypeScript passed, 19 new AU02 tests, two original tone tests and five vehicle release validation tests passed (26/26, 3 files). Initial lint reported one unused decoder fixture parameter; fix 6a9b168 removes it. On exact corrected checkout, sequential set -e command advanced through lint, typecheck and the same targeted tests into npm run build. Release prebuild passed 5/5. Next build started optimized compilation; sandbox expired before final build result could be retrieved (HTTP 410 sandbox_stopped). Do not mark production build, full Vitest suite, real browser decoding/listening or visual tests passed. Audio context and decoding tests use mocked Web Audio nodes and synthetic byte fixtures, not real samples or physical audio output.

## AU03 gate

Audition and analyze licensed source files, choose calibrated RPM/load windows, edit seamless loops, obtain appropriate source quality, and commit verified derived binary assets through an authorized file upload/checkout. Add explicit review/provenance entries to sampleManifest.json, then implement measured RPM crossfade and load mixing. Do not enable any unapproved recording. Preserve synthesized fallback and verify actual browser decode and user listening. The branch remains Draft; deploymentEnabled=false through AU07, no GitHub Actions dispatched, no Preview or Production deployment, no merge.

Status: AU02 architecture and targeted regression implemented; binary integration and full build/browser verification remain open.
