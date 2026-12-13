# I02 — Architecture audit
Baseline dd3f9f67; I01 CI 49081456550 passed. Static source inspection, not physical calibration.

## Verified code boundaries
- GameProvider owns one runtime; runtime owns selected stock setup, input, state and simulation clock. Phaser reads snapshots; no second physics clock. Route policy pauses outside Play.
- Vehicle registry validates IDs, chassis and engine/gearbox calibrations, freezes nested curves/ratios, resolves fitment. Preview still resolves stock configuration only.
- Runtime advances stepVehicle once per fixed tick; physics integrates up to 240 Hz substeps, consumes shift edges only on first substep. Engine, gearbox, axle torque, contact patch, resistance, weight transfer and suspension are composed in the domain layer.
- Save schema v2 stores player, bindings, settings only; revision-protected storage manager subscribes to meaningful progress changes, not simulation ticks. Reset/restore separate transient state from progress.
- Renderer projection uses physical units; current visuals intentionally remain placeholders.

## Findings and ownership
| ID | Severity / evidence | Required follow-up |
|---|---|---|
| A01 | High: runtime constructs default drop clock; long frames silently omit simulation steps even though retain mode exists. | I03: retain backlog, bounded per-frame work, interruption telemetry. |
| A02 | High: frame driver resets baseline on all non-tick state changes; settings/profile edits can omit active frame time. | I03: reset only on lifecycle transitions. |
| A03 | High for ranked timing: retained backlog samples current held input when executed, not historical wall-time input; hidden/pause boundaries currently discard time without a dedicated interruption signal. | I03 expose backlog and explicit interruption event; P04/P05 define race eligibility and timestamped input/replay policy before competitive timing. |
| A04 | Medium: assembly.ts clamps shaft crank load nonnegative, so negative backdrive computed by transmission.ts is suppressed; engine idle floor prevents actual stall. | P04 launch/clutch calibration and P09 powertrain tuning; verify engine braking/stall requirements before claiming realism. |
| A05 | Medium: controller queues multiple shift edges, gearbox reads only shifts[0], busy shifts ignored; no disposition for additional edges. | P04/P05 define accepted/rejected/queued shift policy; regression for rapid inputs. |
| A06 | Medium: vehicle.ts calls axleGripLimitNm with equal left/right limits, aggregate axle states; split-grip differential behavior not observable in integrated model. Suspension travel is diagnostic and axle load derives from previous acceleration. | P04 traction checks, P09 tuning, P13 calibration; do not claim independent wheel or full suspension simulation. |
| A07 | Medium: stock-only runtime, dryStrip fixed, automatic:false; conversion and automatic model logic not connected to playable configuration. | P04/P05 session/road and control policy; P07–P09 ownership/configuration. |
| A08 | Medium: heat, wear and engine condition are transient; damageEnabled optional and not enabled by current preview; no authoritative race result. | P04 preserve state across burnout/launch; P05 timing/results; P07–P10 durable ownership and maintenance. |
| A09 | Low: renderer uses stock geometry and placeholder camera; diagnostics update with simulation ticks. | P12 presentation optimization; no production assets now. |
| A10 | Deferred: save v2 single profile, IndexedDB, no owned vehicle/transaction ledger; current save contract must not be silently replaced. | P06.1 planned migration and economy service. |

I02 records the audit, not completion of these deferred systems. I03 addresses clock issues A01–A03 at the runtime boundary only; actual race eligibility, start/finish interpolation, timestamped input and physical device performance remain unverified. No new dependencies or save changes. I04 runs final regression gate and I05 synchronizes roadmap.
