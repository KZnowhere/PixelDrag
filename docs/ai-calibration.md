# AI08 — Fairness and difficulty calibration

## Controlled trials
Three stock reference vehicles (FWD / RWD / AWD diesel) on professional quarter, airport half and desert mile, respectively. Seven levels × three fixed seeds × three scenarios = 63 trials. Same vehicle within each scenario; no archetype, conversion or upgrade effect, no burnout to isolate driver skill. Actual launch/shift policies and P05 beam timing. Report median RT, ET, total, trap speed, finish count and total-time spread in CI as AI08_CALIBRATION. Require all trials finish and Legendary median RT and total are lower than Rookie in each controlled scenario; adjacent distributions may overlap. Seeds 0, 42, 2026. Deterministic replay of seed 42. No artificial speed, acceleration, elapsed time, position, power or winner override.

## Fairness
Actual player/AI parity at every tick for all 11 stock builds on industrial surface, with identical pedals and road. Existing tests cover three drivetrain parity and preparation, seven difficulty runs and six archetypes. Real dual-match tests cover all three distances, both trees, actual red light, interruption and immutable lane state. Frame batching 1 vs 3 ticks must reproduce identical state. Winner from shared green and first valid crossing, ties within .001 ms. No payout or progression mutation.

## Limitations
Three seeds per scenario are an initial calibration gate, not a statistically exhaustive difficulty ranking. More seeds, all vehicle/track combinations, actual devices, human win rates and future parts/tuning/upgrade economics require later calibration. No guaranteed monotonic ET across all vehicles or runs. Do not silently weaken checks. Final latest-head CI required before release approval; no automatic merge or deploy.
