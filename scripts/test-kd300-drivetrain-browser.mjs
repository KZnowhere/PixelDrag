// Isolated actual Chromium Web Audio smoke, not full gameplay or listening approval.
import {createServer} from "node:http";
import {build} from "esbuild";
import {chromium} from "playwright";
const bundle=await build({stdin:{contents:`
import {kd30,kd6,kdDrag} from "./src/game/content/components/kd";
import {createDrivetrainAudio} from "./src/game/presentation/audio/drivetrainAudio";
window.runDrivetrain=async()=>{
 const ctx=new AudioContext(), ex=ctx.createAnalyser(), tr=ctx.createAnalyser();
 ex.fftSize=tr.fftSize=2048;
 ex.connect(ctx.destination);tr.connect(ctx.destination);
 const audio=createDrivetrainAudio(ctx,ex,tr);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const rms=a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)};
 const power={engine:{rpm:3000,throttle:.8,torqueNm:400,boostPa:100000},gearbox:{gear:1,shiftRemainingS:0,missed:false},frontNm:0,rearNm:2500};
 const input={wheelOmega:20,clutch:0,level:1};
 try{
 await ctx.resume();
 const rows=[];
 for(const profile of ["factory","header"]){
  audio.update(kd30,kd6,power,input,profile,.06,.5,true,"truck");
  await wait(300);const signal=rms(ex);
  if(!(signal>.001&&signal<.2))throw Error("Missing exhaust signal "+profile);
  rows.push({profile,exhaustRms:signal,transmissionRms:rms(tr)});
  audio.reset();await wait(180);
  if(rms(ex)>.0001||rms(tr)>.0001)throw Error("Residual audio after reset");
 }
 if(rows[1].exhaustRms<=rows[0].exhaustRms)throw Error("Header coloration not distinct");
 const gearbox=[];
 for(const box of [kd6,kdDrag]){
  audio.update(kd30,box,power,input,"factory",0,0,true,"truck");await wait(300);
  const signal=rms(tr);if(!(signal>.001&&signal<.2))throw Error("Missing transmission signal "+box.id);
  audio.reset();
  const neutral={...power,gearbox:{gear:0,shiftRemainingS:0,missed:false}};
  const disengaged={wheelOmega:0,clutch:1,level:1};
  audio.update(kd30,box,neutral,disengaged,"factory",0,0,true,"truck");await wait(180);
  if(rms(tr)>.0001)throw Error("Unexpected neutral signal");
  audio.update(kd30,box,{...power,gearbox:{gear:1,shiftRemainingS:box.shiftTimeS,missed:false}},disengaged,"factory",0,0,true,"truck");
  await wait(40);const shift=rms(tr);if(shift<.0001)throw Error("Missing shift envelope");
  await wait(400);if(rms(tr)>.0001)throw Error("Shift envelope failed to end");
  gearbox.push({id:box.id,transmissionRms:signal,shiftRms:shift});
  audio.reset();
 }
 await wait(180);return {rows,gearbox,afterReset:{exhaust:rms(ex),transmission:rms(tr)}};
 }finally{audio.dispose();ex.disconnect();tr.disconnect();await ctx.close();}
};
`,resolveDir:process.cwd(),loader:"js"},bundle:true,write:false,platform:"browser",format:"iife"});
const html='<!doctype html><button id="run">Test drivetrain</button><script src="/test.js"></script><script>document.querySelector("#run").onclick=()=>{window.result=window.runDrivetrain()}</script>';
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
