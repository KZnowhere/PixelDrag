// Explicit isolated Chromium audio smoke; no deployment and no real audio device required.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
const bundle=await build({stdin:{contents:`
import {audioRegistry} from "./src/game/presentation/audio/audioAssets";
import {createAudioBufferCache} from "./src/game/presentation/audio/audioBufferCache";
import {createAudioMixer} from "./src/game/presentation/audio/audioMixer";
import {createSamplePlayer} from "./src/game/presentation/audio/samplePlayer";
import {createEngineAudio,kdEngineAnchors} from "./src/game/presentation/audio/engineAudio";
import {defaultSettings} from "./src/game/application/settings";
window.runAudioCheck=async()=>{
 const ctx=new AudioContext(), mixer=createAudioMixer(ctx), cache=createAudioBufferCache(ctx,audioRegistry);
 const player=createSamplePlayer(ctx,audioRegistry,cache,mixer), engine=createEngineAudio(player);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const analyser=ctx.createAnalyser();mixer.master.connect(analyser);mixer.setSettings(defaultSettings);
 try{
  await ctx.resume();
  const decoded=[];
  for(const a of kdEngineAnchors){const b=await cache.load(a.id);if(!b)throw Error("Decode failed "+a.id);decoded.push({id:a.id,duration:b.duration,rate:b.sampleRate,channels:b.numberOfChannels});}
  const measurements=[];
  for(const rpm of [750,1837,2687,4500]){
   let coverage=0;
   for(let i=0;i<60;i++){coverage=engine.update(rpm,.65,.05,true);await wait(20);if(coverage>.95)break;}
   if(coverage<.9)throw Error("Insufficient ready coverage "+rpm+" "+coverage);
   await wait(150);engine.update(rpm,.65,.05,true);
   const signal=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(signal);
   const rms=Math.sqrt(signal.reduce((a,b)=>a+b*b,0)/signal.length);
   if(!(rms>.0001 && rms<.5))throw Error("Unexpected signal "+rpm+" "+rms);
   measurements.push({rpm,coverage,rms});
  }
  engine.reset();player.stopAll();if(player.activeCount()!==0)throw Error("Audio leak");
  return {decoded,measurements,activeAfterStop:player.activeCount(),context:ctx.state};
 }finally{engine.reset();player.dispose();mixer.dispose();analyser.disconnect();await ctx.close();}
};
`,resolveDir:process.cwd(),loader:"js"},bundle:true,write:false,platform:"browser",format:"iife"});
const html='<!doctype html><button id="run">Run audio test</button><script src="/test.js"></script><script>document.querySelector("#run").onclick=()=>{window.result=window.runAudioCheck()}</script>';
const allowed=new Set(["/assets/audio/kd30-t/v2/kd30_idle_740.wav","/assets/audio/kd30-t/v2/kd30_mid_1840.wav","/assets/audio/kd30-t/v2/kd30_high_2700.wav"]);
const server=createServer(async(req,res)=>{
 try{
  if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(html);}
  else if(req.url==="/test.js"){res.setHeader("Content-Type","application/javascript");res.end(bundle.outputFiles[0].contents);}
  else if(allowed.has(req.url)){res.setHeader("Content-Type","audio/wav");res.end(await readFile("public"+req.url));}
  else {res.statusCode=404;res.end();}
 }catch{res.statusCode=500;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.locator("#run").click();
 const result=await page.evaluate(()=>window.result);
 console.log(JSON.stringify(result,null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
