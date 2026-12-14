/** Canonical lock encoding. V1 included every installed ID; V2 excludes cosmetics.
 * Caller supplies validated IDs. No implicit acceptance of a mismatched old lock. */
export type LockCar = {
  configuration: { vehicleId: string; engineId: string; transmissionId: string;
    layout?: string; conversionParts?: readonly string[] };
  installed?: readonly string[];
  tune?: Readonly<Record<string, number>>;
};
export function encodeCupLock(car: LockCar, ids: readonly string[] = car.installed ?? []) {
  const c = car.configuration;
  return JSON.stringify([c.vehicleId,c.engineId,c.transmissionId,c.layout,
    [...(c.conversionParts ?? [])].sort(),[...ids].sort(),Object.entries(car.tune ?? {}).sort()]);
}
export function migrateCupLock(version: number, lock: string, car: LockCar, performance: readonly string[]) {
  const canonical = encodeCupLock(car, performance);
  if ((version !== 1 && version !== 2) ||
      lock !== (version === 1 ? encodeCupLock(car) : canonical)) throw Error("Cup build is locked");
  return canonical;
}
