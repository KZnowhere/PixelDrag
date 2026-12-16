// Reproduce the exact technical AU03 edit; never invoked by runtime/build.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
const [sourceDir, outputDir, ffmpeg = "ffmpeg"] = process.argv.slice(2);
if (!sourceDir || !outputDir) throw Error("Usage: node scripts/prepare-kd300-engine-loops.mjs SOURCE_DIR OUTPUT_DIR [FFMPEG_PATH]");
const input = JSON.parse(await readFile(new URL("../docs/audio/au01-sources.json",import.meta.url),"utf8"));
const provenance = JSON.parse(await readFile(new URL("../docs/audio/au03-loop-provenance.json",import.meta.url),"utf8"));
const hash = b => createHash("sha256").update(b).digest("hex");
const destination = resolve(outputDir);
await mkdir(destination,{recursive:true});
const decoded = new Map();
function ff(args,data) {
  const result = spawnSync(ffmpeg,["-v","error",...args],{input:data,maxBuffer:20*1024*1024});
  if(result.error || result.status!==0) throw Error("FFmpeg failed: "+(result.error??result.stderr.toString()));
  return result.stdout;
}
for (const p of provenance.samples) {
  if (!decoded.has(p.sourceId)) {
    const source = input.samples.find(s=>s.id===p.sourceId);
    const path = join(resolve(sourceDir),source.filename);
    const bytes = await readFile(path);
    if (bytes.length!==source.bytes || hash(bytes)!==source.sha256) throw Error("Unverified source "+source.id);
    const raw=ff(["-i",path,"-ac","1","-ar","24000","-f","f32le","pipe:1"]);
    decoded.set(p.sourceId,new Float32Array(raw.buffer,raw.byteOffset,raw.length/4));
  }
  const x=decoded.get(p.sourceId), offset=Math.round(p.start*24000), len=p.period*p.cycles, overlap=p.period*p.fadeCycles;
  const clip=x.slice(offset,offset+len+overlap);
  if(clip.length!==len+overlap)throw Error("Source window too short");
  const mean=clip.reduce((s,v)=>s+v,0)/clip.length, y=new Float32Array(len);
  for(let i=0;i<len;i++){
    const w=i<overlap?.5-.5*Math.cos(Math.PI*i/overlap):1;
    y[i]=i<overlap?clip[len+i]*(1-w)+clip[i]*w-mean:clip[i]-mean;
  }
  const rms=Math.sqrt(y.reduce((s,v)=>s+v*v,0)/y.length), peak=y.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  const gain=Math.min(.15/Math.max(rms,1e-6),.85/Math.max(peak,1e-6));
  const floats=Buffer.from(y.map(v=>v*gain).buffer);
  // Use a seekable output file so WAV chunk sizes are finalized, as in AU03.
  const out=join(destination,p.id+".wav");
  const result=spawnSync(ffmpeg,["-v","error","-y","-f","f32le","-ar","24000","-ac","1","-i","pipe:0","-ar","16000","-c:a","pcm_s16le","-map_metadata","-1",out],{input:floats});
  if(result.error||result.status!==0)throw Error("FFmpeg output failed");
  const wav=await readFile(out);
  if(wav.length!==p.bytes||hash(wav)!==p.sha256)throw Error("Derived file differs from reviewed bytes: "+p.id+"; FFmpeg version or processing differs; do not publish automatically");
  console.log("Verified",p.id,wav.length,p.sha256);
}
