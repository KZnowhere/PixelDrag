// Actual isolated Chromium audio graph smoke, not gameplay E2E or listening approval.
import {createServer} from "node:http";
import {build} from "esbuild";
import {chromium} from "playwright";
const bundle=await build({stdin:{contents:`
import {fitted} from "./src/game/domain/workshop";
import {kairoId} from "./src/game/content/vehicles/diesel-truck/kairo-d300-ec-2026";
import {parkedVehicle} from "./src/game/domain/physics/vehicle";
import {radiusM} from "./src/game/domain/physics/tire";
import {createTireAudio,planTireMix} from "./src/game/presentation/audio/tireAudio";
window.runTires=async()=>{
 const ctx=new AudioContext(), tireBus=ctx.createAnalyser(),road=ctx.createAnalyser(),brake=ctx.createAnalyser();
 for(const a of [tireBus,road,brake]){a.fftSize=4096;a.connect(ctx.destination);}
 const graph=createTireAudio(ctx,tireBus,road,brake),setup=fitted(kairoId),parked=parkedVehicle(20);
 const spin={...parked.front,omega:65,slip:.98,slipPowerW:85000};
 const input={brake:0,running:true,motionComplete:false};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const rms=a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)};
 const signals=()=>({tire:rms(tireBus),road:rms(road),brake:rms(brake)});
 const silent=s=>Object.values(s).every(n=>n<.0001);
 try{
  await ctx.resume();
  graph.update(setup,parked,input);await wait(180);
  if(!silent(signals()))throw Error("Idle noise");
  const rows=[];
  for(const [label,front,rear] of [["FWD",spin,parked.rear],["RWD",parked.front,spin],["AWD",spin,spin]]){
   const v={...parked,front,rear};
   graph.update(setup,v,input);await wait(300);
   const signal=signals(),targets=planTireMix(setup,v,input);
   if(!(signal.tire>.0005&&signal.tire<.2))throw Error("Unexpected tire output "+label);
   if(signal.road>.0001||signal.brake>.0001)throw Error("Unexpected stationary road/brake audio");
   rows.push({label,frontGain:targets.front.gain,rearGain:targets.rear.gain,...signal});
   graph.reset();await wait(180);if(!silent(signals()))throw Error("Reset leak");
  }
  const v={...parked,speedMps:30,front:{...parked.front,omega:30/radiusM(setup.frontTire)},rear:{...parked.rear,omega:30/radiusM(setup.rearTire)}};
  graph.update(setup,v,{...input,brake:.8});await wait(300);
  const moving=signals();
  if(moving.road<.0001||moving.brake<.0001||moving.tire>.0001)throw Error("Unexpected rolling/brake signal");
  graph.update(setup,v,{...input,motionComplete:true});await wait(180);
  const complete=signals();if(!silent(complete))throw Error("Runoff audio leak");
  return {rows,moving,complete};
 }finally{graph.dispose();for(const a of [tireBus,road,brake])a.disconnect();await ctx.close();}
};
`,resolveDir:process.cwd(),loader:"js"},bundle:true,write:false,platform:"browser",format:"iife"});
const html='<!doctype html><button id="run">Test tires</button><script src="/test.js"></script><script>document.querySelector("#run").onclick=()=>{window.result=window.runTires()}</script>';
const server=createServer((req,res)=>{
 if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end(html);}
 else if(req.url==="/test.js"){res.setHeader("Content-Type","application/javascript");res.end(bundle.outputFiles[0].contents);}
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
