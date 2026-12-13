import { emptyProgression } from "./progression";
import { describe, expect, it } from "vitest";
import { createPlayerProfile, normalizePlayerName, renamePlayer, STARTING_CREDITS } from "./player";
const id = "123e4567-e89b-42d3-a456-426614174000";
describe("player profile", () => {
  it("creates immutable starting values and unplayed stats", () => {
    const player = createPlayerProfile(id, "Racer 73");
    expect(player).toEqual({ id, name: "Racer 73", level: 1, xp: 0, credits: STARTING_CREDITS, progression: emptyProgression(),
      stats: { racesCompleted: 0, wins: 0, losses: 0, bestQuarterMileMs: null, totalDistanceM: 0 } });
    expect(Object.isFrozen(player)).toBe(true);
    expect(Object.isFrozen(player.stats)).toBe(true);
    expect(Object.isFrozen(player.progression)).toBe(true);
  });
  it("supports Thai and normalizes Unicode and spaces", () => {
    expect(normalizePlayerName("  นักแข่ง  73 ")).toBe("นักแข่ง 73");
    expect(normalizePlayerName("Cafe\u0301")).toBe("Café");
  });
  it.each(["", "a", "x".repeat(25), "<script>", "A\nB", "A\u202eB", "__"])("rejects invalid name %j", name => {
    expect(() => normalizePlayerName(name)).toThrow(RangeError);
  });
  it("rejects invalid identifiers", () => expect(() => createPlayerProfile("fake", "Racer")).toThrow(RangeError));
  it("renames without changing identity or progression", () => {
    const original = createPlayerProfile(id, "Racer");
    const renamed = renamePlayer(original, " Racer 2 ");
    expect(renamed).toEqual({ ...original, name: "Racer 2" });
    expect(renamed.stats).toBe(original.stats);
    expect(renamePlayer(renamed, "Racer 2")).toBe(renamed);
  });
});
