import { categoryRegistry, type VehicleCategory } from "./categories";
import type { ChassisDefinition, EngineDefinition, TransmissionDefinition, VehicleCatalog, VehicleConfiguration } from "./definitions";

/** Content is immutable model data, never player ownership or save state. */
export interface VehicleContentPackage {
  readonly schemaVersion: 1;
  readonly identity: {
    readonly manufacturer: string;
    readonly model: string;
    readonly variant: string;
    readonly modelYear: number;
    readonly tags: readonly string[];
  };
  readonly chassis: ChassisDefinition;
  readonly priceCredits: number;
  readonly visual: {
    readonly assetId: string;
    readonly manifestPath: string;
  };
  /** Paths/IDs describe future assets; their existence and quality are release gates in VC04/D07+. */
  readonly audioProfileId?: string;
  readonly evidence: readonly {
    readonly kind: "manufacturer" | "measured" | "estimated" | "fictional";
    readonly reference: string;
    readonly scope: string;
  }[];
  /** Explicit supported configurations; shared fitment remains the authority. */
  readonly compatibleBuilds: readonly {
    readonly id: string;
    readonly configuration: VehicleConfiguration;
  }[];
}

export interface ContentLibrary {
  readonly vehicles: readonly VehicleContentPackage[];
  readonly engines: readonly EngineDefinition[];
  readonly transmissions: readonly TransmissionDefinition[];
}
export const vehicleAssetRoot = (category: VehicleCategory, id: string) =>
  "assets/vehicles/" + category + "/" + id;
const validId = (value: string) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const nonempty = (value: string) => typeof value === "string" && !!value.trim();
const reject = (reason: string): never => { throw new RangeError(reason); };
const evidenceKinds = ["manufacturer", "measured", "estimated", "fictional"];

/** Strict package identity and metadata checks. Mechanical checks run in the existing registry. */
export function validateContentPackage(pkg: VehicleContentPackage): void {
  const { chassis: car, identity, visual } = pkg;
  if (pkg.schemaVersion !== 1 || !validId(car.id)) reject("Invalid content package version or ID");
  categoryRegistry.get(car.category);
  if (![identity.manufacturer, identity.model, identity.variant].every(nonempty) ||
      !Number.isSafeInteger(identity.modelYear) || identity.modelYear < 1886 || identity.modelYear > 2200 ||
      !Array.isArray(identity.tags) || !identity.tags.every(validId) ||
      new Set(identity.tags).size !== identity.tags.length) reject("Invalid vehicle content identity");
  if (!Number.isSafeInteger(pkg.priceCredits) || pkg.priceCredits <= 0) reject("Invalid vehicle price");
  if (!validId(visual.assetId) || visual.assetId !== car.visualAssetId ||
      visual.manifestPath !== vehicleAssetRoot(car.category, car.id) + "/manifest.json")
    reject("Invalid vehicle asset manifest");
  if (pkg.audioProfileId !== undefined && !validId(pkg.audioProfileId)) reject("Invalid audio profile ID");
  if (!Array.isArray(pkg.evidence) || !pkg.evidence.length ||
      !pkg.evidence.every(e => evidenceKinds.includes(e.kind) && nonempty(e.reference) && nonempty(e.scope)))
    reject("Missing vehicle specification provenance");
  if (!Array.isArray(pkg.compatibleBuilds)) reject("Invalid compatible builds");
  const seen = new Set<string>();
  for (const build of pkg.compatibleBuilds) {
    if (!validId(build.id) || seen.has(build.id) || build.configuration.vehicleId !== car.id)
      reject("Invalid or duplicate compatible build");
    seen.add(build.id);
  }
}

/** Merge independently authored packages and shared components. Never overwrite legacy IDs. */
export function assembleVehicleContent(legacy: VehicleCatalog, library: ContentLibrary) {
  const byId = new Map<string, VehicleContentPackage>();
  const ids = new Set(legacy.vehicles.map(v => v.id));
  const assetIds = new Set(legacy.vehicles.map(v => v.visualAssetId));
  for (const pkg of library.vehicles) {
    validateContentPackage(pkg);
    if (ids.has(pkg.chassis.id)) reject("Duplicate vehicle ID: " + pkg.chassis.id);
    if (assetIds.has(pkg.visual.assetId)) reject("Duplicate vehicle visual asset: " + pkg.visual.assetId);
    ids.add(pkg.chassis.id);
    assetIds.add(pkg.visual.assetId);
    const copy: VehicleContentPackage = Object.freeze({
      ...pkg,
      identity: Object.freeze({ ...pkg.identity, tags: Object.freeze([...pkg.identity.tags]) }),
      chassis: Object.freeze({ ...pkg.chassis }),
      visual: Object.freeze({ ...pkg.visual }),
      evidence: Object.freeze(pkg.evidence.map(e => Object.freeze({ ...e }))),
      compatibleBuilds: Object.freeze(pkg.compatibleBuilds.map(b => Object.freeze({
        id: b.id,
        configuration: Object.freeze({
          ...b.configuration,
          ...(b.configuration.conversionParts === undefined ? {} : {
            conversionParts: Object.freeze([...b.configuration.conversionParts]),
          }),
        }),
      }))),
    });
    byId.set(copy.chassis.id, copy);
  }
  const catalog: VehicleCatalog = {
    vehicles: [...legacy.vehicles, ...Array.from(byId.values(), pkg => pkg.chassis)],
    engines: [...legacy.engines, ...library.engines],
    transmissions: [...legacy.transmissions, ...library.transmissions],
  };
  return Object.freeze({
    catalog,
    getPackage: (id: string) => byId.get(id),
    listPackages: () => Object.freeze([...byId.values()]),
    listByCategory: (id: VehicleCategory) => {
      categoryRegistry.get(id);
      return Object.freeze([...byId.values()].filter(pkg => pkg.chassis.category === id));
    },
  });
}
