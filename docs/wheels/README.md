# Cosmetic rim artwork

Run `CHROMIUM_PATH=/usr/bin/chromium npm run export:wheels` from the repository root on Node 22. Omit the environment variable with a Playwright-installed Chromium. Append `-- --check` for a byte comparison using the same browser build. The exporter bundles the same TypeScript geometry as the vehicle renderer. No imported photography, fonts or lettering enter the wheel pixels.

## Reference and projection notes

All six supplied product URLs returned HTTP 403 at the network proxy, including a retry. The supplied written visual descriptions informed these original shapes. No product identification was independently verified. In particular, 04 uses the provisional five-spoke direction and has its own editable concave profile.

| ID | Shape decision |
| --- | --- |
| 01 | Six straight, thick blades with radiused roots and stepped lip |
| 02 | Ten tapered spokes, small five-lug center, half-pitch offset |
| 03 | Ten raised ridges, flared ends and larger shadowed hub |
| 04 | Five wide blades with a deep center, satin face and machined edge |
| 05 | Six groups of two parallel rails around a recessed hub and double ring |
| 06 | Fine single spokes, exposed bore and thin single ring |

The vehicle manifest uses 48 pixels per metre. The D300 wheel canvas spans 33 pixels, including the tire. Its stock rim occupies a centered 19-pixel face. Each axle reads its own manifest anchor. Garage, staging, both race orientations and the finish camera retain the lateral projection. The camera changes framing and scale. There is no additional quarter-turn.

Each directory contains a 128 px detailed preview, 64 px master and paint mask, 48 px thumbnail, 23 px enlarged garage face, 19 px stock-size gameplay face and an 8 by 6 animation atlas at 19 px per frame. The mask encodes nine material steps as multiples of 27 in grayscale. Fixed hardware is transparent in the mask. At runtime each rim is sampled on the actual target grid, including other rim sizes, with dedicated narrow-spoke rules below 36 px. The rotor vents follow axle phase. The caliper and light stay fixed. The tire is drawn by the original renderer.

![Default finish, master, native and enlarged details](default.png)

## Using the collection

Go to **Shop → Cosmetics → Wheels**, or use **Wheels** in Garage → Appearance. Select a thumbnail, choose a finish and pick Front, Rear or Both. The toggle on the car alternates between the proposed and saved appearance. The axle readouts describe the saved appearance. Size + adds one pixel to the visual rim radius within the tire. Reset to stock clears the selected axle overrides and reveals the player's previous trim and hardware.

Each design costs 300 credits once per local profile, using the provisional price in [CW01](../cw01-cosmetic-wheels.md). All twelve finishes and both visual sizes come with it. Buying adds one item to the existing inventory. Equipping saves a choice on the current owned vehicle. There is no resale or separate charge for each axle. The enabled Buy action opens a confirmation with the wallet balance. Insufficient credit disables confirmation and the transaction layer checks the balance again.

- The [catalog](../../src/game/domain/parts/wheels.ts) defines the six design IDs and validates the optional `rims.front` and `rims.rear` entries. Each is an ID, finish and visual size. Saves without these fields show the original appearance.
- The [store](../../src/game/domain/store.ts) reads quantities from existing part rows. The profile repository checks the canonical reference and price before committing through the same ledger. Gear, mechanical wheels, split tires, exhaust parts, paint and cup locks keep their existing meaning.
- The [renderer](../../src/game/presentation/art/rims/design.ts) uses indexed materials for the rim lip, blades, recesses and hub. The [finish palettes](../../src/game/presentation/art/rims/palettes.ts) leave the barrel, brake hardware, bore and lugs alone. The six paired groups in 05 use lateral offsets from each spoke axis.
- The [animation](../../src/game/presentation/art/motion.ts) reads each axle's signed angular speed. The display tracks low speeds literally and eases toward 7.7 rad/s at high speeds so ten-spoke patterns keep advancing at 30 fps. Neither the visual angle nor the radius feeds back into the physics state. The frame cache is keyed by axle, tire, wheel, finish and fitment.

## Visual review

| Sheet | What to compare |
| --- | --- |
| [Common silver](silver.png) | Compare all six at 128, 64 and 19 px with an additional 4× native sample. On 02 the slim spokes straddle the vertical axis. On 03 a vertical spoke, raised ridges and a wider hub fill more of the face. The open bore and narrow 06 spokes leave more space. |
| [All 72 finish combinations](finishes.png) | The nine-step paint ramps retain highlights on the darker finishes and shadow on the brighter finishes. |
| Vehicle fitment (regeneration pending) | The old mixed D300/prototype sheet was removed in PVR03. Run `node scripts/wheel-views.mjs` to generate a D300-only sheet; visually verify before committing it. |
| [Stationary and rotating samples](motion.png) | Native D300 wheel frames 0 through 8 enlarged three times without smoothing. |
| [Wheel shop](shop.png) | Portrait and two short landscape layouts with the same preview. |
| [Preview and garage](garage.png) | Gold twin spokes on both axles, then a separately saved blue front and bronze rear. |
| [In motion](views.png) | A real solo pass with racing silver 05, from burnout through a camera resize. |
| [Timing and runoff](runoff.png) | Staged, coasting, braking and the final results screen. The slip replaces the canvas once the car stops. |

## Reproducing the evidence

Use Node 22, the locked dependencies and Playwright Chromium. The production catalog also uses WebKit. Set `CHROMIUM_PATH` if using a system Chromium. The capture command runs against a local production build and never publishes it.

```sh
npm run export:wheels -- --check
node scripts/wheel-views.mjs
npm run build
export WHEEL_CAPTURE_DIR="$(mktemp -d)"
npx playwright test -c playwright.catalog.config.ts wheels.catalog --project=catalog-desktop
node scripts/wheel-captures.mjs
```

The exporter checks each PNG byte for byte, including the default sheet. The comparison scripts use real renderer output and unscaled browser screenshots. UI timing, fonts and browser versions can affect the captured screens. See the [CW08 verification report](verification.md) for tests and release status.
