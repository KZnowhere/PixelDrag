# KD300 modular body

## KB01 · Factory and architecture audit

Main 7235c2da992c07a82c48e61548cfb3a908222a49 includes the head of PR #18, d4252fce95e34b0d8af133581aabe87bc6949346, and Graphics V2. The merge contains the FR01 inventory, FR02 purchase contract, FR03 removal of recipe transactions and UI, FR04 showroom and garage changes, FR05 preservation tests, FR06 career and cup checks, and FR07 archive and pending claim tests. [The FR08 report](../factory-only/fr08-regression-report.md) left the browser gate open. We verify the merged tree locally and keep the FR branch deployment setting unchanged.

[Reference library](reference-library.md) · [Factory manifest and nine image hashes](factory.json) · [Factory showroom](factory.png)

### Geometry

The released `kairo-d300-ec-2026` uses a 251×81 grid at 48 units per metre. Front and rear centers are (208,65) and (58,65), radii 16 and ground Y 81. Wheelbase is 150 grid units or 3.125 m. The body canvas adds 32 units behind the bed and 12 above the cab. The 1×, 2× and 3× body, garage and showroom samples use exactly these coordinates. Compare with `node scripts/kd300-factory.mjs`. The baseline is fixed to the original merge revision.

| Path under src/game | Current responsibility and coupling | Design decision |
|---|---|---|
| presentation/art/manifest.ts | Vehicle package and anchors, including side outlet (87,67), exhaust (17,65), spoiler (12,21), front bumper (248,59), rear bumper (2,57) | Preserve every original anchor. Use local paths and additional mount metadata in this coordinate system |
| presentation/art/d300.ts | shell paints rail, bed, cab and nose together. pickupGlass includes mirror and seats. bumpers and sillAndPipe share kit. bedEquipment and hardware add accessories over coachwork | Keep the factory painter as the source for unchanged regions. Cut out replaced geometry, paint the surviving frame, insert skins then fittings. Keep wells and lights in the correct foreground |
| presentation/art/car.ts and visualLayout.ts | Showcases share the shell and two independent wheel caches with racing. Existing numeric fields participate in texture keys | Key visible body choices by slot. Give calipers an axle key. Reuse the same rendering for thumbnails |
| presentation/art/materials.ts and motion.ts | Environment lights and contact shadow. The diesel plume knows only rear and side origins | Apply lighting after composition. Share tip, direction and smoke coordinates. Retain torque, throttle, boost and particle gates |
| domain/parts/style.ts and store.ts | 15 free fields, functional hardware, explicit overrides and a paid titanium tip. Dealer passes an empty look | Keep numeric values readable. Resolve sparse body overrides above the existing appearance projection |
| domain/parts/registry.ts and application/profiles/repository.ts | 47 original items plus six wheel unlocks. Five-field rows, explicit classifications, inventory, atomic wallet verification | Append individual paid cosmetic IDs. Keep material, dependency and paint metadata out of the mechanical rows |
| domain/progression.ts and domain/parts/mechanical.ts | Configuration, 48 installed IDs, per-vehicle rims and validated numeric trim. Mechanical projection excludes appearance | Add an optional bounded slot map. Validate ownership after reading inventory. Do not use installation capacity for body choices |
| presentation/vehicles/Garage.tsx, Store.tsx and WheelShop.tsx | Numeric garage drafts, inventory filters and wheel preview, session transactions and runtime garage updates | Reuse those services. Filter to individual parts, retain factory-only dealership and existing wheel UI |

### Mount and dependency matrix

The side view uses paired installation for matching left and right components. Each pair is one SKU. The near side represents both. The extended cab has one short panel and quarter light on each side. Door removal is outside this release. Positions below are body-local, before ride-height displacement. Each listed item has one independent slot. Unlisted interactions are compatible.

| Group | Slots and mounts | Dependencies |
|---|---|---|
| Nose | Front bumper, grille, front hook, intercooler, support | Support and cooler sit behind the bumper and show through the apertures. Hook mounts to frame. Select grille independently |
| Front aero | Lip and paired canards on valance | Require a fitted bumper |
| Lamps | Paired headlights, fog housings and tail lights | Fog housings require a factory or street nose. An open or deleted nose leaves no housing |
| Hood | Skin above engine, paired pins | A removed hood exposes the engine and suspends pins |
| Arches | Paired front fenders, paired rear quarters, paired vents, paired mudguards | Separate axle skins. A cut front arch loses the accessory vent mounting face |
| Cab | Paired doors, rear cab skins, handles, mirrors, glass and trim | Fixed pillars remain. Mirror removal leaves a blanking plate |
| Interior | Seats and trim, cage and side nets | Nets attach to the cabin window frame. Glass remains above the cage |
| Lower side | Paired skirts and steps | Skirts and steps share rocker clearance. A skirt takes priority |
| Roof and finish | Roof accessory, antenna and paired carbon accents | Separate roof and pillar mounts |
| Rear | Rear bumper, diffuser and tow hook | Diffuser needs a factory or street bumper. Hook mounts to chassis |
| Bed | Tailgate, bed lining, cover, roll bar, cross bracing and fuel cell | Covers hide bed-mounted accessories and lining. The lining persists underneath |
| Rear aero | Lip, wings and drag plate in the spoiler slot | Require a fitted tailgate |
| Drag | Wheelie bar and chute | Independent rear frame mounts |
| Exhaust | Layout, metal finish and tip shape | Side route exits through the skirt. Hood and fender routes use the engine and front arch mounting positions. Dual rear outlets share a material and shape |
| Brakes | Paired caliper finish | Visible behind the face, with separate existing wheels and tire hardware |

The absent field inherits the original trim or factory state. An explicit factory choice overrides legacy trim. A removed part is a distinct saved selection. A parent change suspends unsupported accessories. Ownership stays intact and the saved accessory can reappear when its mount returns. The shop must explain the blocked mount and provide individual or full restoration.

### Implementation and acceptance

1. KB02 establishes catalog identity, costs, defaults, removal, validation and deterministic legacy resolution. Preserve free choices and the independent axle equipment.
2. KB03 separates nose and rear structures, grilles, lips, bumper deletes and visible mounts.
3. KB04 adds panel masks, carbon, open hood and tailgate interiors and separate front and rear arches.
4. KB05 places glass, trim, accessories, lamps and exhaust outlets with the existing simulation-driven effects.
5. KB06 adds shop and inventory controls, generated thumbnails, preview comparisons and both languages.
6. KB07 verifies migration and persistence, profile and tournament isolation, saved overrides and shared cache keys.
7. KB08 runs the release gates and captures individual variants and mixed QA examples. Keep the implementation local until validation.

Factory acceptance requires the same registered vehicle, stock configuration, 12,500-credit acquisition, single dealer model, axle contacts, nine raster samples, protected part and wheel IDs, tuning behavior, wallet rules and race timing. Restoration must retain purchased items and functional hardware. No shipped component can refer to an unimplemented drawing.

### Legacy raster survey

[Side-by-side differences](legacy.png) against the merged silver factory body. Frames are 897 × 291 at density 3. A one-field change per frame isolates the affected stock materials before any new painting. Bounds are inclusive in logical units after subtracting the texture origin. The survey counts every changed RGBA sample, including transparency.

| Numeric field | Changed pixels | Bounding box | Free migration target |
|---|---:|---|---|
| kit 1 | 9,182 | 1,42 to 251,68 | Street bumpers, street skirt and lip |
| kit 2 | 9,182 | 1,42 to 251,68 | Open nose, minimal rear, extended skirt and splitter |
| wing 1 | 2,060 | −5,6 to 25,22 | GT wing |
| wing 2 | 724 | 2,15 to 20,21 | Lip spoiler |
| pipe 1 | 234 | 18,65 to 30,66 | Burnt titanium |
| pipe 2 | 1,034 | 17,64 to 95,70 | Side exit |
| hood 1 | 2,170 | 190,22 to 245,34 | OEM carbon |
| flares 1 | 11,003 | 32,39 to 234,66 | Riveted arches on both axles |
| cover 1 | 2,959 | 5,19 to 93,22 | Factory bed cover |
| cage 1 | 1,150 | 105,5 to 151,22 | Street cage |
| bar 1 | 2,797 | −28,59 to 25,78 | Extended wheelie bar |
| chute 1 | 2,112 | −18,39 to 6,56 | Single parachute |

Use additive, per-vehicle slot overrides and a pure read-time adapter. Zero, absent and explicitly removed have different meanings. Editing just one part must leave every other derived component and original saved field readable. Keep the profile wallet, unlock rows, backup serializer and hardware installation capacity unchanged.

### Equipment boundaries

[The mount inventory](mounts.md) lists 46 planned slots with 176 selections. The first entry of each row is its reset state. Prices for new purchases are one-time profile unlocks in credits, like the independent rim designs. The 47 hardware and tip rows and six rim rows retain their original IDs, compatibility and pricing. Free trim migrations, factory fittings and removal actions have no checkout. Keep a unique prefixed ID per new part, and keep that ID distinct from the short option code saved under its slot. Reject unknown slots, wrong-slot values, malformed selections and unowned paid parts during save validation.

| Boundary | Audit finding | Required test |
|---|---|---|
| Inventory and wallet | The repository checks kind, price, ownership delta, optional atomic installation and receipt ID. The existing equipment list caps at 48 | Use partPurchase, register only paid additions in the wallet, disallow duplicate or forged purchases, and keep the sparse body map separate from installed hardware |
| Tournament | An active playable owner may change cosmetics. The mechanical key serializes configuration, filtered installations and tuning | Preserve that key and the entire bracket through a purchase and edit. Reject an archived owner |
| Backup | The parser reconstructs each vehicle explicitly and checks references after reading inventory | Validate the new optional field on load and restoration. Read numeric saves without changing their bytes during preview |
| Race | The renderer reads the same appearance as the garage. Diesel haze requires detail, throttle and positive torque | Replace outlet coordinates only. Test identical simulation, trap, finish and awards |
| Cache | Ten shell entries and 192 wheel frames are retained by the renderer | Order body selections deterministically, vary only the wheel key for calipers and keep camera and suspension outside shell identity |
| Occlusion | The camera shows the near side, the tailgate return and the stepped nose | Reserve load-box material behind the tail skin, mechanical silhouettes behind deletes and a frame under the cab. Keep light lenses and wheel lips in front |

Acceptance includes an inspection at density 1 as well as the HD master. At a minimum, check all 150 independent front bumper, grille and rear bumper combinations, every individual selection, low and high suspension positions, and mixed vehicles with the original rim system. A part with a hidden mount needs a reason in the editor and a reversible recovery path.
