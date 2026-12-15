# Local milestone log

### GR01 · graphics architecture audit

Completed. Captured the single release build and inspected its garage. The inventory, release checks, cleanup, typecheck and lint passed. Original browser capture reported the missing favicon. See README for measurements and the migration strategy.
### GR02 · HD rendering engine

Completed. Added bounded DPI-aware Phaser backing surfaces, smooth HD sampling and 1× to 3× authoring grids. Supplied the missing app icon and raised the pending claim above the header. Inspected grid.png from Chromium. All 31 art tests, type checking and 97 preservation comparisons passed.
### GR03 · modular vehicle rendering

Completed. Shared independently keyed shell and axle textures between the showcase and the race. The first Chromium render exposed a missing reflection helper import. Restored it and inspected all six variants. The renderer exercised all three densities and checked cache independence. All 31 art tests and TypeScript passed.
### GR04 · HD vehicle remaster

Completed. Rebuilt the D300 crown, glazing, door stampings, lamps, recessed wells, metalwork, hood and running gear using authored paths, gradients and micro-details at master density. Inspected the stock truck and six variations in Chromium. All 36 art and release tests passed, with the native source inventory unchanged.
### GR05 · cosmetic parts remaster

Completed. Reconstructed steel wheels, sidewalls, tread, visible hardware and the six established rim previews. Exposure samples follow axle velocity. Verified 1,152 rotating axle images, six generated files and 106 cosmetic tests. Inspected the six configurations and confirmed source preservation. A preflight found an incorrect stock-only burnout readout. The correction requires a new browser build.
### GR06 · materials lighting and shadows

Completed. Added directional environment lighting, soft contact shading, reflection falloff and finish-aware highlights. Type checking caught missing track presets. Added all three, repeated the check and inspected nine lighting samples. The art suite passed 31 cases and the original inventory matched.
### GR07 · garage and dealership graphics

Completed. Generated the two workshop compositions and the sunset showroom, updated the harbor and added zoom and preset comparisons. Inspected the rendered bay and dealer. Production build, nine asset comparisons, 36 art and vehicle tests and 11 targeted browser checks passed, including archive recovery and converted AWD. No errors in the driving capture. Performance is remeasured in isolation in GR10.
### GR08 · racing environment and VFX

Completed. Added two levels of four parallax planes for each of six tracks, launch debris, heat refraction, smoke, shift cues, exposure and timing boards. Inspected strips.png, a renderer contact sheet using explicit sample poses. TypeScript, 187 art and racing tests and all source checks passed. Actual timed driving is tested separately.
### GR09 · responsive rendering and optimization

Completed. The bounded backing canvas follows screen density and viewport aspect. Separated standard and simple budgets from motion preferences. Production build and 35 art tests passed. Inspected the production capture at 1280×720, 390×844 and 844×390. No browser errors. Chromium averaged 58.05 FPS and 17.23 ms per race paint with a 16.54 MiB JS heap. Static build output measured 2,492,765 bytes.

### GR10 · full migration and regression verification

Completed locally. Regenerated and reviewed 104 screenshots of the released D300 and four comparison sheets. Confirmed the preserved inventory, archive handling and delivery of all 59 public files. An isolated high-DPI run revealed a floating-point resize comparison overriding the 30 FPS setting. Fixed it and added a landscape timing and paint-count regression. The final stock runs measured 56.95, 57.42 and 29.64 FPS. The production build, 842 unit and integration tests, 54 catalog cases, 46 applicable gameplay cases and 7 visual cases passed including documented reruns. Three WebKit CDP cases are skipped by design. See [verification](verification.md) for limitations and sampling methods.
