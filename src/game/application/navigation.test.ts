import { describe, expect, it } from "vitest";
import { applyScreenPolicy, garageLinks, destinations, resolveScreen } from "./navigation";
import { ownedRuntime as createGameRuntime } from "./ownedRuntime.testSupport";
import { STEP_MS } from "./clock";

describe("navigation", () => {
  it("defines distinct stable screen IDs and URLs", () => {
    expect(new Set(destinations.map(x => x.id)).size).toBe(6);
    expect(new Set(destinations.map(x => x.href)).size).toBe(6);
    expect(destinations.map(x => x.id)).toEqual(["home", "play", "garage", "shop", "profile", "settings"]);
  });
  it.each(destinations)("resolves $href", destination => {
    expect(resolveScreen(destination.href)).toBe(destination);
  });
  it("connects the garage to existing routes without duplicating actions",()=>{
    expect(new Set(garageLinks.map(([,href])=>href)).size).toBe(garageLinks.length);
    for(const [,href] of garageLinks) expect(resolveScreen(href.split("?")[0])).toBeDefined();
  });
  it("normalizes trailing slashes and rejects unknown routes", () => {
    expect(resolveScreen("/play/")?.id).toBe("play");
    expect(resolveScreen("/unknown")).toBeUndefined();
    expect(resolveScreen("/play/unknown")).toBeUndefined();
  });
  it("pauses on navigation without resetting state and never auto-resumes", () => {
    const runtime = createGameRuntime();
    runtime.start();
    runtime.advance(STEP_MS * 2);
    applyScreenPolicy("/garage", runtime);
    runtime.advance(1000);
    expect(runtime.getSnapshot()).toMatchObject({ status: "paused", tick: 2 });
    applyScreenPolicy("/play", runtime);
    expect(runtime.getSnapshot()).toMatchObject({ status: "paused", tick: 2 });
    runtime.start();
    runtime.advance(STEP_MS);
    expect(runtime.getSnapshot().tick).toBe(3);
  });
  it("keeps running while on Play, but pauses for unknown screens", () => {
    const runtime = createGameRuntime();
    runtime.start();
    applyScreenPolicy("/play", runtime);
    expect(runtime.getSnapshot().status).toBe("running");
    applyScreenPolicy("/missing", runtime);
    expect(runtime.getSnapshot().status).toBe("paused");
  });
});
