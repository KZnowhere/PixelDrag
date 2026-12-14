/** Legacy visual-only choices. Numeric indexes and validation are preserved verbatim. */
export const styleOptions = {
  paint: ["Mint", "Ice", "Ember", "Cherry", "Ocean", "Violet"],
  stripe: ["Clean", "Flash", "Club"],
  wing: ["None", "GT", "Lip"],
  kit: ["Stock", "Aero", "Sprint"],
  wheel: ["Silver", "Gold", "White", "Rose"],
  pipe: ["Steel", "Titanium"],
  cage: ["None", "Cross"],
  offset: ["Standard", "Wide"],
};
export const truckOptions = {
  ...styleOptions,
  kit: ["Stock", "Street", "Drag"],
  wheel: ["Steel", "Gold", "White", "Rose"],
  pipe: ["Steel", "Titanium", "Side exit"],
  custom: ["Use palette"],
  finish: ["Factory", "Matte", "Metallic"],
  hood: ["Painted", "Carbon"],
  flares: ["Factory", "Wide arch"],
  cover: ["Open", "Tonneau"],
  bar: ["None", "Wheelie bar"],
  chute: ["None", "Parachute"],
};
export type StyleField = keyof typeof truckOptions;
// Optional additive fields: absent means legacy installed-part visual precedence.
// Existing style options and index meanings remain unchanged.
export type Style = Partial<Record<StyleField | "wheelOverride" | "pipeOverride", number>>;
export function parseStyle(value: unknown, pickup = false): Style {
  const options: Record<string, readonly string[]> = pickup ? truckOptions : styleOptions;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid paint");
  for (const [k, v] of Object.entries(value)) {
    const field = k === "wheelOverride" ? "wheel" : k === "pipeOverride" ? "pipe" : k;
    if (
      !Object.hasOwn(options, field) ||
      !Number.isInteger(v) ||
      v < 0 ||
      v >= (field === "custom" ? 0x1000001 : options[field].length)
    )
      throw new Error("Unknown trim");
  }
  return Object.freeze({ ...value });
}
/** Read-only catalog projection. Free style choices are not inventory SKUs.
 * The legacy scope selects the existing style schema; actual model selection remains
 * with the existing caller (Kairo versus generic). No new persistence fields.
 */
export type StyleScope = "generic" | "kairo";
export function listStyleOptions(scope: StyleScope) {
  if (scope !== "generic" && scope !== "kairo") throw new Error("Unknown style scope");
  const options = scope === "kairo" ? truckOptions : styleOptions;
  return Object.freeze(Object.entries(options).map(([field, values]) => Object.freeze({
    kind: "COSMETIC" as const,
    source: "style" as const,
    scope,
    field: field as StyleField,
    acquisition: "free" as const,
    choices: Object.freeze(values.map((name, index) => Object.freeze({ index, name }))),
    ...(field === "custom" ? { colorRange: Object.freeze({ min: 0, max: 0x1000000, paletteSentinel: 0 }) } : {}),
  })));
}
