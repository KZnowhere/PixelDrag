import { createHash } from "node:crypto";
import { describe, it, expect, vi, afterEach } from "vitest";
import { createAudioRegistry, audioRegistry, type AudioAsset } from "./audioAssets";
import { createAudioBufferCache } from "./audioBufferCache";
import { createAudioMixer } from "./audioMixer";
import { createSamplePlayer } from "./samplePlayer";
import { soundBank } from "./audio";
import { defaultSettings, effectiveVolume } from "../../application/settings";
import { createGameRuntime } from "../../application/runtime";

const payload = new Uint8Array([1, 2, 3, 4]);
const digest = createHash("sha256").update(payload).digest("hex");
const fixture = (id = "fixture"): AudioAsset => ({
  id, engineId: "kd30-t", role: "engine", path: "/assets/audio/kd30-t/v2/" + id + ".wav",
  bytes: payload.length, sha256: digest, sourceId: 379914, author: "fixture only",
  license: "CC0-1.0", reviewedBy: "test fixture", reviewedOn: "2026-12-16", reviewNote: "Synthetic test data, never a real approved recording",
});
const registry = (...ids: string[]) => createAudioRegistry({ version: 1, assets: ids.map(fixture) });
const buffer = { length: 100, numberOfChannels: 1, duration: 1 } as AudioBuffer;
const param = (value = 1) => ({
  value, setTargetAtTime: vi.fn(function(this: { value: number }, next: number) { this.value = next; }),
  setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(),
});
function mockAudio() {
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const gains: ReturnType<typeof gain>[] = [], sources: ReturnType<typeof source>[] = [];
  function gain() { return { ...node(), gain: param() }; }
  function source() {
    return { ...node(), start: vi.fn(), stop: vi.fn(), onended: null as (() => void) | null,
      playbackRate: param(), frequency: param(), buffer: null as AudioBuffer | null,
      type: "", loop: false, loopStart: 0, loopEnd: 0 };
  }
  const raw = {
    state: "running", currentTime: 1, destination: node(),
    createGain: vi.fn(() => { const n = gain(); gains.push(n); return n; }),
    createBufferSource: vi.fn(() => { const n = source(); sources.push(n); return n; }),
    createOscillator: vi.fn(() => { const n = source(); sources.push(n); return n; }),
    decodeAudioData: vi.fn(async () => buffer),
  };
  return { raw, ctx: raw as unknown as AudioContext, gains, sources };
}
const ok = () => new Response(payload.slice());
const fetchOk = () => vi.fn<typeof fetch>(async () => ok());
afterEach(() => vi.unstubAllGlobals());

describe("AU02 approved sample registry", () => {
  it("only registers derived reviewed samples, not AU01 raw candidates", () => {
    expect(audioRegistry.assets.every(a => a.path.endsWith(".wav") && a.reviewNote.includes("Provisional"))).toBe(true);
    expect(audioRegistry.get("379914")).toBeUndefined();
    expect(registry("one").get("one")).toMatchObject({ path: "/assets/audio/kd30-t/v2/one.wav", license: "CC0-1.0" });
  });
  it.each(["https://cdn.freesound.org/a.mp3", "//evil.test/a.mp3", "/assets/audio/kd30-t/v2/../a.wav", "/assets/audio/kd30-t/v2/a.wav?x=1"])("rejects unsafe asset path %s", path => {
    expect(() => createAudioRegistry({ version: 1, assets: [{ ...fixture(), path }] })).toThrow();
  });
  it("rejects duplicate IDs/paths, unknown license, missing review and impossible sizes", () => {
    for (const assets of [[fixture(), fixture()], [fixture(), { ...fixture("other"), path: fixture().path }],
      [{ ...fixture(), license: "CC-BY-NC" }], [{ ...fixture(), reviewedBy: "" }], [{ ...fixture(), bytes: 0 }],
      [{ ...fixture(), sha256: "not-a-hash" }]]) {
      expect(() => createAudioRegistry({ version: 1, assets })).toThrow();
    }
  });
});

describe("AU02 decoded audio cache", () => {
  it("deduplicates concurrent requests, verifies pinned bytes and serves cache", async () => {
    const { raw, ctx } = mockAudio(), fetcher = fetchOk();
    const cache = createAudioBufferCache(ctx, registry("a"), { fetcher });
    const a = cache.load("a"), b = cache.load("a");
    expect(a).toBe(b);
    expect(await a).toBe(buffer); expect(await b).toBe(buffer);
    expect(await cache.load("a")).toBe(buffer);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledWith(fixture("a").path, expect.objectContaining({ mode: "same-origin", redirect: "error" }));
    expect(raw.decodeAudioData).toHaveBeenCalledOnce();
    expect(cache.stats()).toMatchObject({ entries: 1, decodedBytes: 400, pending: 0 });
    cache.dispose();
    expect(cache.stats()).toEqual({ entries: 0, decodedBytes: 0, pending: 0, disposed: true });
  });
  it("does not fetch unapproved samples or after dispose", async () => {
    const { ctx } = mockAudio(), fetcher = fetchOk();
    const cache = createAudioBufferCache(ctx, audioRegistry, { fetcher });
    expect(await cache.load("379914")).toBeNull(); cache.dispose();
    expect(await cache.load("anything")).toBeNull(); expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([new Uint8Array([1]), new Uint8Array([4, 3, 2, 1]), new Uint8Array([1, 2, 3, 4, 5])])("rejects incorrect or truncated bytes before decode", async bytes => {
    const { ctx, raw } = mockAudio();
    const cache = createAudioBufferCache(ctx, registry("a"), { fetcher: vi.fn(async () => new Response(bytes.slice())) });
    expect(await cache.load("a")).toBeNull();
    expect(raw.decodeAudioData).not.toHaveBeenCalled();
    cache.dispose();
  });
  it("backs off after decode failure and permits retry", async () => {
    const { ctx, raw } = mockAudio(), fetcher = fetchOk();
    let time = 0;
    raw.decodeAudioData.mockRejectedValueOnce(Error("decode failed"));
    const cache = createAudioBufferCache(ctx, registry("a"), { fetcher, now: () => time, retryMs: 50 });
    expect(await cache.load("a")).toBeNull();
    expect(await cache.load("a")).toBeNull(); expect(fetcher).toHaveBeenCalledOnce();
    time = 51; expect(await cache.load("a")).toBe(buffer);
    expect(fetcher).toHaveBeenCalledTimes(2); cache.dispose();
  });
  it("bounds the decoded LRU by memory and entry count", async () => {
    const { ctx } = mockAudio(), fetcher = fetchOk();
    const cache = createAudioBufferCache(ctx, registry("a", "b", "c"), { fetcher, maxDecodedBytes: 800, maxEntries: 2 });
    await cache.load("a"); await cache.load("b"); await cache.load("a"); await cache.load("c");
    expect(cache.stats()).toMatchObject({ entries: 2, decodedBytes: 800 });
    await cache.load("b"); expect(fetcher).toHaveBeenCalledTimes(4);
    cache.dispose();
  });
  it("rejects oversized decoded output", async () => {
    const { ctx, raw } = mockAudio();
    raw.decodeAudioData.mockResolvedValueOnce({ ...buffer, length: 1000 } as AudioBuffer);
    const cache = createAudioBufferCache(ctx, registry("a"), { fetcher: fetchOk(), maxDecodedBytes: 400 });
    expect(await cache.load("a")).toBeNull(); expect(cache.stats().entries).toBe(0); cache.dispose();
  });
  it("aborts pending downloads and ignores a late response after dispose", async () => {
    const { ctx, raw } = mockAudio();
    let finish!: (r: Response) => void;
    const fetcher = vi.fn<typeof fetch>(() => new Promise(resolve => { finish = resolve; }));
    const cache = createAudioBufferCache(ctx, registry("a", "b"), { fetcher, maxInflight: 1 });
    const pending = cache.load("a");
    expect(await cache.load("b")).toBeNull();
    cache.dispose(); expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
    finish(ok()); expect(await pending).toBeNull(); expect(raw.decodeAudioData).not.toHaveBeenCalled();
    expect(cache.stats().entries).toBe(0);
  });
});

describe("AU02 mixer, sample voices and legacy lifecycle", () => {
  it("preserves the effective settings volumes and routes independent layers", () => {
    const { ctx } = mockAudio(), m = createAudioMixer(ctx);
    m.setSettings(defaultSettings);
    expect(m.master.gain.value * m.effects.gain.value).toBeCloseTo(effectiveVolume(defaultSettings, "effects"));
    expect(m.master.gain.value * m.music.gain.value).toBeCloseTo(effectiveVolume(defaultSettings, "music"));
    expect(m.layers.engine.connect).toHaveBeenCalledWith(m.effects);
    expect(m.layers.turbo).not.toBe(m.layers.engine);
    m.setSettings({ ...defaultSettings, muted: true });
    expect(m.master.gain.value).toBe(0);
    m.dispose(); m.dispose();
    expect(m.master.disconnect).toHaveBeenCalledOnce();
  });
  it("plays only approved buffers, routes by role and disposes voices/cache", async () => {
    const { ctx, raw, sources } = mockAudio(), r = registry("a");
    const m = createAudioMixer(ctx), c = createAudioBufferCache(ctx, r, { fetcher: fetchOk() });
    const p = createSamplePlayer(ctx, r, c, m);
    expect(await p.play("unknown")).toBeNull();
    expect(await p.play("a", { loop: true, loopEnd: 2 })).toBeNull();
    const voice = await p.play("a", { gain: .4, playbackRate: 1.2, loop: true, loopEnd: .75 });
    expect(voice).not.toBeNull(); expect(raw.createBufferSource).toHaveBeenCalledOnce();
    expect(sources[0]).toMatchObject({ buffer, loop: true, loopEnd: .75, playbackRate: { value: 1.2 } });
    expect(p.activeCount()).toBe(1);
    voice!.stop(); voice!.stop();
    expect(sources[0].stop).toHaveBeenCalledOnce(); expect(p.activeCount()).toBe(0);
    await p.play("a"); p.dispose(); m.dispose();
    expect(sources[1].disconnect).toHaveBeenCalledOnce(); expect(c.stats().disposed).toBe(true);
  });
  it("prevents a pending sample from starting after stopAll or suspended context", async () => {
    const { ctx, raw } = mockAudio(), r = registry("a"), m = createAudioMixer(ctx);
    let finish!: (r: Response) => void;
    const c = createAudioBufferCache(ctx, r, { fetcher: vi.fn<typeof fetch>(() => new Promise(resolve => { finish = resolve; })) });
    const p = createSamplePlayer(ctx, r, c, m);
    const pending = p.play("a"); p.stopAll(); finish(ok());
    expect(await pending).toBeNull();
    raw.state = "suspended"; expect(await p.play("a")).toBeNull();
    expect(raw.createBufferSource).not.toHaveBeenCalled();
    p.dispose(); m.dispose();
  });
  it("keeps synthesized bank alive before a race and disposes all created voices", () => {
    vi.stubGlobal("document", { hidden: false });
    const { ctx, raw, sources, gains } = mockAudio();
    const runtime = createGameRuntime();
    const bank = soundBank(ctx, runtime);
    expect(raw.createOscillator).toHaveBeenCalledTimes(8);
    expect(raw.createBufferSource).not.toHaveBeenCalled();
    bank.select(); bank.menu(); expect(sources.length).toBe(17);
    bank.off(); bank.off();
    for (const source of sources) expect(source.disconnect).toHaveBeenCalledOnce();
    for (const gain of gains) expect(gain.disconnect).toHaveBeenCalledOnce();
    bank.confirm(); expect(sources.length).toBe(17);
  });
});
