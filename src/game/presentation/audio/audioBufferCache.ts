import { MAX_DECODED_ASSET_BYTES, type AudioAsset, type AudioRegistry } from "./audioAssets";

type CacheOptions = {
  fetcher?: typeof fetch;
  now?: () => number;
  maxDecodedBytes?: number;
  maxEntries?: number;
  maxInflight?: number;
  retryMs?: number;
};
type Cached = { buffer: AudioBuffer; bytes: number };

async function readPinned(response: Response, asset: AudioAsset): Promise<ArrayBuffer> {
  if (!response.ok || !response.body) throw Error("Audio fetch failed");
  const bytes = new Uint8Array(asset.bytes);
  const reader = response.body.getReader();
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > bytes.length) throw Error("Audio exceeds pinned size");
      bytes.set(value, offset);
      offset += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (offset !== bytes.length) throw Error("Incomplete audio");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  if (hex !== asset.sha256) throw Error("Audio hash mismatch");
  return bytes.buffer;
}

/** Per AudioContext, bounded LRU. Missing/invalid samples return null so synthesis continues. */
export function createAudioBufferCache(ctx: BaseAudioContext, registry: AudioRegistry, options: CacheOptions = {}) {
  const fetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  const now = options.now ?? (() => Date.now());
  const budget = options.maxDecodedBytes ?? 24 * 1024 * 1024;
  const maxEntries = options.maxEntries ?? 12;
  const maxInflight = options.maxInflight ?? 3;
  const retryMs = options.retryMs ?? 10_000;
  const cache = new Map<string, Cached>();
  const pending = new Map<string, { controller: AbortController; promise: Promise<AudioBuffer | null> }>();
  const failed = new Map<string, number>();
  let total = 0, disposed = false;
  const load = (id: string): Promise<AudioBuffer | null> => {
    if (disposed || ctx.state === "closed") return Promise.resolve(null);
    const asset = registry.get(id);
    if (!asset) return Promise.resolve(null);
    const cached = cache.get(id);
    if (cached) {
      cache.delete(id); cache.set(id, cached);
      return Promise.resolve(cached.buffer);
    }
    const existing = pending.get(id);
    if (existing) return existing.promise;
    if (now() < (failed.get(id) ?? -Infinity) || pending.size >= maxInflight) return Promise.resolve(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const promise = (async () => {
      try {
        const response = await fetcher(asset.path, { mode: "same-origin", credentials: "same-origin", redirect: "error", signal: controller.signal });
        const data = await readPinned(response, asset);
        if (disposed || controller.signal.aborted || ctx.state === "closed") return null;
        const buffer = await ctx.decodeAudioData(data);
        if (disposed || controller.signal.aborted) return null;
        const bytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
        if (!Number.isSafeInteger(bytes) || bytes <= 0 || buffer.numberOfChannels > 2 ||
          !Number.isFinite(buffer.duration) || buffer.duration <= 0 || buffer.duration > 60 ||
          bytes > Math.min(MAX_DECODED_ASSET_BYTES, budget) || maxEntries < 1) throw Error("Decoded audio exceeds budget");
        while (cache.size && (total + bytes > budget || cache.size >= maxEntries)) {
          const oldest = cache.keys().next().value!;
          total -= cache.get(oldest)!.bytes; cache.delete(oldest);
        }
        cache.set(id, { buffer, bytes }); total += bytes; failed.delete(id);
        return buffer;
      } catch {
        if (!disposed) failed.set(id, now() + retryMs);
        return null;
      } finally {
        clearTimeout(timer);
      }
    })().finally(() => { pending.delete(id); });
    pending.set(id, { controller, promise });
    return promise;
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const entry of pending.values()) entry.controller.abort();
    pending.clear(); cache.clear(); failed.clear(); total = 0;
  };
  return { load, dispose, stats: () => ({ entries: cache.size, decodedBytes: total, pending: pending.size, disposed }) };
}
export type AudioBufferCache = ReturnType<typeof createAudioBufferCache>;
