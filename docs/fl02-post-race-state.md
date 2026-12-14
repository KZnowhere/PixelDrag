# FL02 — Post-race state machine

Extends FL01 (08c965b). Official RaceState, timing, trap measurements, telemetry and finish event remain unchanged. The transient PostRaceState is reset by the existing initialGameState path; it is not serialized.

- Motion phases: idle → finishCrossed → cinematic → deceleration → complete. Fixed simulation ticks control transitions. Existing 60-tick neutral-input FL01 coast is preserved: cinematic begins on the next tick; deceleration is a placeholder marker from tick 30; motion completes at tick 60.
- resultsReady is independent of motion and follows existing match resolution rules (including cancelled-match presentation). A solo finish is ready immediately. An unfinished rival continues on the authoritative clock even if the player coast ends. The existing full-screen Slip waits for both conditions; diagnostic RaceResults may display while motion continues. FL05 will implement an overlay. No actual camera or braking changes in FL02.
- Pause or preview stop can terminate presentation without modifying recorded ET. Active AI interruption keeps the existing cancel policy. Reset clears the lifecycle. postRaceChanged emits only when phase or result readiness changes, including reset.
- Existing automatic settlement remains untouched; resultsReady is NOT a claim or proof of payment. Manual reward-claim lifecycle belongs to FL06, and physical AI runoff to FL07.

## Verification
Local Node 22 isolated execution of the exact postRace.ts source: 4 tests passed (phase boundaries, match ordering, interruption/reset, validation). Standalone strict TypeScript check passed. Added Vitest domain and actual runtime regression assertions to the repository, but the full repository cannot be cloned from this environment (DNS resolution of github.com fails); integration, project lint/typecheck, Vitest suite, build and Playwright are not run. FL01 full verification also remains pending. No new workflow or manual CI; use [skip ci]. Do not merge or deploy.
