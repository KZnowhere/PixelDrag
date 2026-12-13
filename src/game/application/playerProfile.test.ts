import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "./runtime";
import { applyScreenPolicy } from "./navigation";
import { STEP_MS } from "./clock";
const id = "123e4567-e89b-42d3-a456-426614174000";
const otherId = "123e4567-e89b-42d3-a456-426614174001";

describe("runtime player profile", () => {
  it("starts without a profile and creates exactly one", () => {
    const game = createGameRuntime();
    expect(game.getSnapshot().player).toBeNull();
    game.createPlayer(id, "Driver");
    const original = game.getSnapshot();
    expect(() => game.createPlayer(otherId, "Other")).toThrow();
    expect(game.getSnapshot()).toBe(original);
  });
  it("rejects invalid creation and rename without state mutation", () => {
    const game = createGameRuntime();
    const before = game.getSnapshot();
    expect(() => game.renamePlayer("Driver")).toThrow();
    expect(() => game.createPlayer(id, "")).toThrow();
    expect(game.getSnapshot()).toBe(before);
    game.createPlayer(id, "Driver");
    const created = game.getSnapshot();
    expect(() => game.renamePlayer("<bad>")).toThrow();
    expect(game.getSnapshot()).toBe(created);
  });
  it("preserves identity, progression and stats across ticks, navigation and clock reset", () => {
    const game = createGameRuntime();
    game.createPlayer(id, "Driver");
    const player = game.getSnapshot().player;
    game.start();
    game.advance(STEP_MS * 2);
    applyScreenPolicy("/profile", game);
    game.reset();
    expect(game.getSnapshot().player).toBe(player);
    expect(game.getSnapshot().tick).toBe(0);
    game.renamePlayer("Driver 2");
    expect(game.getSnapshot().player).toMatchObject({ id, name: "Driver 2", level: 1, xp: 0 });
    expect(game.getSnapshot().player?.stats).toBe(player?.stats);
  });
  it("publishes committed profile changes and ignores unchanged rename", () => {
    const game = createGameRuntime();
    const actions: string[] = [];
    game.on("stateChanged", event => {
      expect(game.getSnapshot()).toBe(event.current);
      actions.push(event.action);
    });
    const notify = vi.fn();
    game.subscribe(notify);
    game.createPlayer(id, "Driver");
    game.renamePlayer(" Driver ");
    game.renamePlayer("Driver 2");
    expect(actions).toEqual(["profileCreated", "profileRenamed"]);
    expect(notify).toHaveBeenCalledTimes(2);
  });
  it("isolates separate game sessions", () => {
    const game = createGameRuntime(), other = createGameRuntime();
    game.createPlayer(id, "Driver");
    other.createPlayer(otherId, "Other");
    expect(game.getSnapshot().player?.id).toBe(id);
    expect(other.getSnapshot().player?.id).toBe(otherId);
  });
});
