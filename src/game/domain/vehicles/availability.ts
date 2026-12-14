import { prototypeCatalog, vehicleRegistry } from "./catalog";
import { categoryRegistry, type VehicleCategory } from "./categories";

/** VC02: resolvable legacy chassis are not necessarily playable content.
 * The allowlist stays empty until a vehicle passes its individual content PR.
 * VC03/VC04 will add the package and release lifecycle; this is the fail-closed seam.
 */
export const releasedVehicleIds: readonly string[] = Object.freeze([]);

export function createCatalogAvailability(ids: readonly string[], fixtures = false) {
  const unique = new Set(ids);
  if (unique.size !== ids.length) throw new Error("Duplicate available vehicle");
  const vehicles = Object.freeze(ids.map(id => vehicleRegistry.getVehicle(id)));
  return Object.freeze({
    fixtures,
    listVehicles: () => vehicles,
    listByCategory: (category: VehicleCategory) => {
      categoryRegistry.get(category);
      return Object.freeze(vehicles.filter(v => v.category === category));
    },
    listCategories: (includeEmpty = true) => Object.freeze(
      categoryRegistry.group(vehicles)
        .filter(group => includeEmpty || group.vehicles.length > 0)
        .map(group => Object.freeze({ ...group.category, count: group.vehicles.length })),
    ),
    has: (id: string) => unique.has(id),
    require: (id: string) => {
      if (!unique.has(id)) throw new Error("Vehicle unavailable in the playable catalog");
    },
  });
}
export type CatalogAvailability = ReturnType<typeof createCatalogAvailability>;
export const productionCatalog = createCatalogAvailability(releasedVehicleIds);

/** Only the explicitly separate fixture build and Vitest may play prototype content.
 * No query parameter, local storage setting, or profile can activate fixture mode.
 */
export const fixtureCatalog = createCatalogAvailability(
  prototypeCatalog.vehicles.map(v => v.id), true,
);
export const playableCatalog =
  process.env.NODE_ENV === "test" || process.env.NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES === "1"
    ? fixtureCatalog : productionCatalog;

type Ownership = { readonly vehicles: readonly { readonly id: string; readonly configuration: { readonly vehicleId: string } }[] };
/** Keep existing legacy records valid; reject newly acquired or substituted chassis. */
export function assertNewOwnership(previous: Ownership | undefined, next: Ownership, availability = playableCatalog) {
  for (const car of next.vehicles) {
    if (!previous?.vehicles.some(old => old.id === car.id && old.configuration.vehicleId === car.configuration.vehicleId))
      availability.require(car.configuration.vehicleId);
  }
}
