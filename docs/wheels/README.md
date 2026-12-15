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
