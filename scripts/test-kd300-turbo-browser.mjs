// Explicit Chromium smoke test for actual turbo synthesis, separate from game E2E.
import {createServer} from "node:http";
import {build} from "esbuild";
import {chromium} from "playwright";
const result=await build({stdin:{contents:`
import {kd30} from "./src/game/content/components/kd";
import {turboSpec} from "./src/game/domain/vehicles/dieselParts";
import {createTurboAudio} from "./src/game/presentation/audio/turboAudio";
window.runTurbo=async()=>{
 const ctx=new AudioContext(), analyser=ctx.createAnalyser();
 analyser.connect(ctx.destination); analyser.fftSize=4096;
 const turbo=createTurboAudio(ctx,analyser);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const rms=()=>{const x=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(x);return Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length)};
 try {
 await ctx.resume();
 const rows=[];
 for(const id of ["factory","kd-vgt","kd-big","kd-compound"]){
   const engine={...kd30,...turboSpec(kd30,id==="factory"?[]:[id])};
   const boostPa=engine.maxBoostPa*.8;
   const t=turbo.update(engine,{rpm:3000,throttle:.8,boostPa},1,true);
   await wait(300);
   const signal=rms();
   if(!(signal>.001&&signal<.2))throw Error("Unexpected output "+id+" "+signal);
   const release=turbo.update(engine,{rpm:2900,throttle:.05,boostPa:boostPa*.7},1,true);
   if(release.release<=0)throw Error("Missing release response "+id);
   rows.push({id,boostPa,primaryHz:t.primaryHz,secondaryHz:t.secondaryGain?t.secondaryHz:null,rms:signal,release:release.release});
   turbo.reset();await wait(180);
   if(rms()>.0001)throw Error("Residual signal after reset "+id);
 }
 turbo.update(kd30,{rpm:750,throttle:0,boostPa:0},1,true);await wait(180);
 if(rms()>.0001)throw Error("Audible idle");
 return {rows,idleRms:rms(),context:ctx.state};
 } finally {turbo.dispose();analyser.disconnect();await ctx.close();}
};
`,resolveDir:process.cwd(),loader:"js"},bundle:true,write:false,platform:"browser",format:"iife"});
const html='<!doctype html><button id="run">Test turbo</button><script src="/test.js"></script><script>document.querySelector("#run").onclick=()=>{window.result=window.runTurbo()}</script>';
const server=createServer((req,res)=>{
 if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(html);}
 else if(req.url==="/test.js"){res.setHeader("Content-Type","application/javascript");res.end(result.outputFiles[0].contents);}
 else{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.locator("#run").click();
 console.log(JSON.stringify(await page.evaluate(()=>window.result),null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
