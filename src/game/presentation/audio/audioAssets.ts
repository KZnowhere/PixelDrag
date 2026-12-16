import manifest from "./sampleManifest.json";

export const sampleRoles = ["engine", "turbo", "exhaust", "transmission", "tires", "effects"] as const;
export type SampleRole = typeof sampleRoles[number];
export interface AudioAsset {
  readonly id: string;
  readonly engineId: "kd30-t";
  readonly role: SampleRole;
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly sourceId: number;
  readonly author: string;
  readonly license: "CC0-1.0";
  readonly reviewedBy: string;
  readonly reviewedOn: string;
  readonly reviewNote: string;
}
export const MAX_ENCODED_BYTES = 8 * 1024 * 1024;
export const MAX_DECODED_ASSET_BYTES = 8 * 1024 * 1024;
const nonempty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
export function createAudioRegistry(value: unknown) {
  if (!value || typeof value !== "object") throw Error("Invalid audio manifest");
  const m = value as { version?: unknown; assets?: unknown };
  if (m.version !== 1 || !Array.isArray(m.assets) || m.assets.length > 128) throw Error("Invalid audio manifest version or size");
  const entries = new Map<string, Readonly<AudioAsset>>();
  const paths = new Set<string>();
  for (const input of m.assets) {
    if (!input || typeof input !== "object") throw Error("Invalid audio asset");
    const a = input as AudioAsset;
    if (!nonempty(a.id) || !/^[a-z0-9_-]{1,80}$/.test(a.id) || a.engineId !== "kd30-t" ||
      !sampleRoles.includes(a.role) || !nonempty(a.path) ||
      !/^\/assets\/audio\/kd30-t\/v2\/[a-z0-9_-]+\.(wav|mp3|ogg)$/.test(a.path) ||
      !Number.isSafeInteger(a.bytes) || a.bytes < 1 || a.bytes > MAX_ENCODED_BYTES ||
      !nonempty(a.sha256) || !/^[a-f0-9]{64}$/.test(a.sha256) ||
      !Number.isSafeInteger(a.sourceId) || a.sourceId < 1 || a.license !== "CC0-1.0" ||
      !nonempty(a.author) || !nonempty(a.reviewedBy) || !nonempty(a.reviewNote) ||
      !nonempty(a.reviewedOn) || !/^\d{4}-\d{2}-\d{2}$/.test(a.reviewedOn) ||
      entries.has(a.id) || paths.has(a.path)) throw Error("Invalid or duplicate audio asset: " + a.id);
    // Copy only the supported fields; no external URL or candidate flags reach runtime.
    entries.set(a.id, Object.freeze({ id: a.id, engineId: a.engineId, role: a.role, path: a.path,
      bytes: a.bytes, sha256: a.sha256, sourceId: a.sourceId, author: a.author, license: a.license,
      reviewedBy: a.reviewedBy, reviewedOn: a.reviewedOn, reviewNote: a.reviewNote }));
    paths.add(a.path);
  }
  const assets = Object.freeze([...entries.values()]);
  return Object.freeze({ assets, get: (id: string) => entries.get(id) });
}
export type AudioRegistry = ReturnType<typeof createAudioRegistry>;
// AU01 candidates are not approved loops. An empty approved list intentionally selects synthesis.
export const audioRegistry = createAudioRegistry(manifest);
