#!/usr/bin/env node
// Explicit AU01 acquisition only. Never executed by build, CI or runtime.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, basename } from "node:path";
const manifest = JSON.parse(await readFile(new URL("../docs/audio/au01-sources.json", import.meta.url), "utf8"));
const args = process.argv.slice(2);
let dir = join(tmpdir(), "pixeldrag-au01"), verifyOnly = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--verify-only") verifyOnly = true;
  else if (args[i] === "--dir" && args[i + 1]) dir = resolve(args[++i]);
  else throw Error("Usage: node scripts/acquire-kd300-audio.mjs [--dir PATH] [--verify-only]");
}
const check = (s, data) => {
  if (data.length !== s.bytes || createHash("sha256").update(data).digest("hex") !== s.sha256)
    throw Error("Size/hash mismatch for " + s.id + "; review source before replacing the pinned manifest");
  if (data[0] !== 0xff || (data[1] & 0xe0) !== 0xe0) throw Error("Unexpected MP3 frame header for " + s.id);
};
await mkdir(dir, { recursive: true });
for (const s of manifest.samples) {
  const url = new URL(s.previewUrl);
  if (s.license !== "CC0-1.0" || url.protocol !== "https:" || url.hostname !== "cdn.freesound.org" || !url.pathname.startsWith("/previews/") || basename(s.filename) !== s.filename || !/^\d+\.mp3$/.test(s.filename) || !Number.isSafeInteger(s.bytes) || s.bytes < 1 || s.bytes > 10_000_000 || !/^[a-f0-9]{64}$/.test(s.sha256)) throw Error("Invalid source manifest entry " + s.id);
  const file = join(dir, s.filename);
  let data;
  try { data = await readFile(file); }
  catch (e) { if (e.code !== "ENOENT" || verifyOnly) throw e; }
  if (data) {
    check(s, data);
    console.log("Verified cached " + s.id + " " + data.length + " bytes");
    continue;
  }
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(120_000) });
  if (!response.ok || !response.body) throw Error("Download failed " + s.id + ": " + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > s.bytes) throw Error("Download larger than pinned size " + s.id);
    chunks.push(chunk);
  }
  data = Buffer.concat(chunks);
  check(s, data);
  const partial = file + ".partial-" + process.pid;
  try { await writeFile(partial, data, { flag: "wx" }); await rename(partial, file); }
  finally { await unlink(partial).catch(e => { if (e.code !== "ENOENT") throw e; }); }
  console.log("Acquired and verified " + s.id + " " + data.length + " bytes");
}
console.log("Verified " + manifest.samples.length + " AU01 source candidates in " + dir);
