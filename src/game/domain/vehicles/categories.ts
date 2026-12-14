/** Stable persisted IDs. Display labels may change without save migrations. */
export const categoryIds = Object.freeze([
  "hatchback", "sedan", "coupe", "sports", "muscle", "supercar",
  "hypercar", "pickup", "diesel-truck", "classic", "drag",
] as const);
export type VehicleCategory = (typeof categoryIds)[number];

const labels: Readonly<Record<VehicleCategory, string>> = Object.freeze({
  hatchback: "Hatchback", sedan: "Sedan", coupe: "Coupe", sports: "Sports Car",
  muscle: "Muscle Car", supercar: "Supercar", hypercar: "Hypercar",
  pickup: "Pickup", "diesel-truck": "Diesel Pickup", classic: "Classic Car",
  drag: "Purpose-built Drag Car",
});

export interface CategoryDefinition {
  readonly id: VehicleCategory;
  readonly label: string;
  readonly order: number;
}
const entries = Object.freeze(categoryIds.map((id, order): CategoryDefinition =>
  Object.freeze({ id, label: labels[id], order }),
));
export const isVehicleCategory = (value: unknown): value is VehicleCategory =>
  typeof value === "string" && categoryIds.some(id => id === value);

export const categoryRegistry = Object.freeze({
  list: () => entries,
  get: (id: string): CategoryDefinition => {
    const entry = entries.find(c => c.id === id);
    if (!entry) throw new RangeError("Unknown vehicle category: " + id);
    return entry;
  },
  group: <T extends { readonly category: VehicleCategory }>(vehicles: readonly T[]) => {
    for (const vehicle of vehicles) if (!isVehicleCategory(vehicle.category))
      throw new RangeError("Unknown vehicle category: " + vehicle.category);
    return Object.freeze(entries.map(category => Object.freeze({
      category,
      vehicles: Object.freeze(vehicles.filter(v => v.category === category.id)),
    })));
  },
});
