# Kairo Motors D300 Extended Cab 3.0T • 2026

This branch makes `kairo-d300-ec-2026` available through the normal game catalog. The lifecycle reports record a local technical review by Codex. Public distribution, external rights clearance and deployment are separate decisions.

## Reference record

The project brief “Kairo D300 individual vehicle development” specifies a Thai MY2026 Isuzu D‑Max Spacecab 3.0 Ddi S as an engineering reference. The three images supplied with it show a silver lowered truck, a white work truck on steel wheels and a black side elevation. The work truck informs the factory ride height and wheel design. The silver example informs the street trim. The extended side glass, short rear access door, box gap, long load bed and axle spacing are the main proportion cues. The roof starts around 40% of the length, the cowl around 75%. An estimated 0.90 m front overhang leaves 1.205 m behind the rear axle.

All dimensions and rated outputs below come from the brief. Access to [the Thai distributor](https://www.isuzu-tis.com/) returned HTTP 403. Independent confirmation of the exact trim and instrumented acceleration data remains open. The measurements from the simulator are for game balance only.

| Brief input | Value |
| --- | --- |
| L × W × H, wheelbase, clearance | 5,230 × 1,810 × 1,690 mm, 3,125 mm, 190 mm |
| Running gear | 215/70 R15, double wishbone / leaf spring, ventilated disc / drum |
| Fuel and induction | 76 L, common rail four cylinder diesel, 2,999 cc, variable geometry turbo |
| Full load | 450 Nm at 1,600–2,600 rpm, 140 kW at 3,600 rpm |
| Manual RWD | 4.508, 2.449, 1.474, 1, 0.726, 0.578, reverse 4.193, final 3.727 |

Kairo Motors, D300 and KD30‑T are provisional fictional names. No outside logo, badge, photo, commercial sprite or recorded sound is included. The original lamp graphics, grille, bumpers and body creases are specific to this game. The reference pictures have no redistribution license on file. Before public release, check the names and visual design in the intended markets for trademarks, trade dress and registered designs. Obtain permission for any protected material before distributing a reproduction.

## Play the model

Start a profile and open **Dealership → Diesel Pickup**. The D300 costs 12,500 of the initial 15,000 credits. Choose **Owned · Drive** for Garage. The dealership always shows the factory configuration and never sells a preconfigured modified build. Buy individual performance or cosmetic parts and install them in Inventory. Previously modified vehicles retain their fitted parts, appearance, calibration and paid conversion fittings.

Use **Appearance** to change paint, finish, graphics and body parts. **Parts** and **Inventory** control individual hardware. **Performance** changes the engine, transmission or drive layout. **Tune** adjusts gear ratios and final drive in increments of 0.001 on the KD6 and shows the fitted dyno curve. A layout-only swap on this model keeps the suspension, boost and gear settings, clearing the axle-specific differential and split. During an active cup the car is locked.

The model uses the existing profile and LocalStorage formats, owned vehicle ID, parts inventory and wallet transactions. Previous prototype vehicles stay available to their owners through the read-only archive. Only eligible models enter normal AI pools. Career can draw seven rivals from a single model and the Diesel Cup can seed seven distinct opponents. An event with no eligible stock opponents stays unavailable.

[View the dealership](kairo-d300-showroom.png) · [Historical Pro Diesel Drag illustration](kairo-d300-pro.png)

## Estimated parameters and compatibility

The following values are simulation assumptions. The package, [KD component data](../src/game/content/components/kd.ts) and [diesel parts](../src/game/domain/vehicles/dieselParts.ts) contain the complete inputs.

| System | Game calibration |
| --- | --- |
| Chassis | 1,790 kg, 55.5% on front axle, centre of gravity 0.68 m, Cd 0.40, frontal area 2.59 m² |
| Suspension and brakes | Equivalent pitch spring 73,500 N/m, damping 5,200 N·s/m, brake bias 69% front, total brake capacity 7,050 Nm |
| Tire | 0.341 m nominal radius from the supplied size, 205 kPa, independently replaceable front and rear compounds |
| Diesel | 750 rpm idle, 4,000 rpm redline, 4,550 rpm limiter, 0.43 kg·m² crank inertia, 28 Nm friction scale, 0.17 s throttle, 16.3 compression, 254 kg engine |
| Charge and fuel | 125 kPa gauge, 0.84 volumetric efficiency, 0.32 s VGT response, 88 mg per firing, 9.5 g/s pump, 42.6 J/mg fuel and 40% brake efficiency |
| KD6 manual | 0.24 s shifts, 96% efficiency, 650 Nm coupling capacity, 12 Nm·s/rad coupling coefficient |
| KD4 automatic | Fictional drag transmission with 2.66, 1.56, 1.00 and 0.70 gears, final 3.08, 1,750 Nm capacity, 2.1 stall multiplication |

The atmospheric torque curve is interpolated between samples. The charge model restores the rated plateau at full boost. The dyno and race engine take the lesser of air-limited and fuel-limited torque. Power follows torque × angular speed. At 3,600 rpm, 371.36 Nm gives 140 kW, about 188 mechanical hp or 190 metric PS. The shared engine applies throttle, friction, the limiter, heat protection and optional heat damage. No individual injector failure or fuel tank depletion is simulated.

The standard open RWD differential can be replaced with an LSD. The AWD quote adds mounts, differential, axles, driveshaft, gearbox mount and transfer case. From stock it costs 5,000 including labor, adds 55 kg and changes the static balance, rotating inertia and drive efficiency from 92% to 87%. The initial 50/50 split can be tuned. Burnouts route braking to the front in RWD and both axles in AWD. RWD-only line lock must be removed before an AWD swap. Returning to stock keeps paid fittings available for later use. The Stock Cup checks the current engine, transmission, layout, tune and installed upgrades.

The utility platform accepts longitudinal swaps through shared fitment checks. FWD has no approved chassis kit. The existing nitrous system requires a gasoline engine. An intake, turbo, fuel delivery and cooling package can be mixed independently, subject to engine compatibility. The automatic assist cross-checks road speed during wheelspin. The shared integrator increases the number of substeps with reflected coupling stiffness to keep the short first gear stable.

## Artwork and sound

![Clockwise from top left, Factory Stock, Street Diesel, Pro Diesel Drag and Drag Street](kairo-d300.png)

[Original source](../src/game/presentation/art/d300.ts) and [wheel source](../src/game/presentation/art/d300Wheels.ts) draw on an integer grid. The [asset manifest](../public/assets/vehicles/diesel-truck/kairo-d300-ec-2026/manifest.json) gives the per-layer hashes, model-space anchors and master origin. The 384 × 160 export places the 251 × 81 body grid at (66, 39). Shared scale is 48 px/m. Rear and front axle centres are (58, 65) and (208, 65), radius 16, with the road at y = 81. The wheelbase spans 150 px. The body rotates about (126, 52). Roof, rails, bumpers, lights, doors, glass, fenders, grille and graphics are authored pixel clusters.

The export includes a wheel-free body, isolated glass, shaded paint mask, two independently addressable wheels, a transparent thumbnail and the KD30 synthesis profile. The four-build sheet is a historical illustration of individually configured loadouts, not selectable presets. Regenerate with `CHROMIUM_PATH=/usr/bin/chromium node scripts/export-d300.mjs`. The script checks for partial alpha and leaves review records untouched.

The runtime renders indexed paint, glass, cage, hood, flares, front and rear bumpers, sill, lamps, exhaust, bed cover, wing, bar, chute and decals in layers. Ride height, shifts, crank phase and pitch transform the body and attachments. Smoke uses wheel slip and dissipated power on each axle. Wheel speed, suspension compression, brake lights, diesel haze and shadows are drawn separately. Trim accessories are visual. Installed tires, wheels, exhaust hardware, engine parts and suspension change the shared simulation. A side pipe graphic alone adds no power.

The Web Audio bank reads the KD30 profile. A four-stroke four-cylinder engine produces two firing pulses per revolution. Starter pulses, load-dependent knock, exhaust, boost whine, shift cues, limiter cuts and tire sound all use live game state. No recording is required.

## Historical loadout measurements

The [test-only loadouts](../src/game/domain/vehicles/historicalLoadouts.testSupport.ts) reproduce the installed parts, tune and appearance used in the original measurements. These are not available as in-game presets or bundled purchases. Additional credits below are historical bundle quotes, not current offers. All four are RWD. PS is rounded from the maximum unrounded dyno power sample.

| Historical loadout | Historical additional credits | hp / PS | Nm | Key changes |
| --- | ---: | ---: | ---: | --- |
| Factory Stock | 0 | 188 / 190 | 450 | KD6, VGT, street tires |
| Street Diesel | 5,480 | 260 / 263 | 623 | Quick vane, ECU, injectors, pump, intercooler, sport tires, −28 mm |
| Drag Street | 13,610 | 415 / 421 | 995 | Race turbo, dual pump, twin-disc KD6, LSD, radial rear, −35 mm |
| Pro Diesel Drag | 26,210 | 712 / 721 | 1,630 | Compound boost, race rail, built internals, KD4, slick rear, traction leaves, stripped body, −40 mm |

## D12 benchmark

Run `npx vitest run src/game/domain/vehicles/kairoBenchmark.test.ts`. The benchmark starts at rest in neutral on the professional strip at 20 °C, applies full throttle, uses assisted shifts and the saved calibration, and advances at 60 Hz. It omits tire warmup, reaction and staging rollout. The shared race clock measures the beams and 66 ft trap zones in one continuous mile. Peak is the greatest speed measured during that run. A fifth run applies the AWD conversion to Factory Stock.

| Configuration | 0–100 km/h, s | 60 ft, s | ¼ mile, s @ km/h | ½ mile, s @ km/h | 1 mile, s @ km/h | Peak km/h |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Factory Stock | 10.954 | 3.648 | 18.089 @ 130.421 | 27.978 @ 158.680 | 44.948 @ 179.024 | 179.188 |
| Street Diesel | 8.853 | 3.418 | 16.682 @ 144.697 | 25.622 @ 173.761 | 40.923 @ 200.006 | 200.179 |
| Drag Street | 7.264 | 3.478 | 15.180 @ 168.119 | 22.881 @ 202.355 | 35.989 @ 232.725 | 232.897 |
| Pro Diesel Drag | 6.971 | 3.905 | 14.288 @ 202.999 | 20.749 @ 236.607 | 32.584 @ 248.485 | 248.523 |
| Factory + AWD | 11.185 | 3.455 | 18.085 @ 127.148 | 28.251 @ 154.261 | 45.630 @ 174.414 | 174.571 |

| Configuration | Driven slip > 15%, s | Upshifts into 2nd and subsequent gears, s | Final front / rear °C |
| --- | ---: | --- | ---: |
| Factory Stock | 2.267 | 2.450, 4.300, 8.150, 15.500, 34.717 | 20.000 / 20.683 |
| Street Diesel | 2.333 | 2.150, 3.800, 6.533, 11.533, 21.917 | 20.000 / 20.868 |
| Drag Street | 1.400 | 2.500, 4.117, 6.500, 10.683, 19.133 | 20.000 / 20.895 |
| Pro Diesel Drag | 2.267 | 4.650, 6.833, 10.083 | 20.000 / 22.799 |
| Factory + AWD | 0.133 | 2.183, 4.033, 8.117, 16.250, 38.933 | 20.030 / 20.000 |

The AWD truck has less wheelspin and a shorter 60 ft time, then loses ground over a mile. The Pro truck takes longest to reach 60 ft on this cold launch and recovers as boost rises. These are simulation outputs for this launch protocol. Reaction time, staged RPM, burnout, shifts, tuning and road conditions affect player results.
