// Render actual body layers and inspection crops with the shared browser rasterizer.
import { withWheelArt } from "./wheel-browser.mjs";
import { writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
const stage=process.argv[2]??"bumpers";
const run = await withWheelArt(`
  import { bodyCatalog, slots } from "./src/game/domain/body/catalog";
  import { manifests } from "./src/game/presentation/art/manifest";
  import { showcase, vehicleBody } from "./src/game/presentation/art/car";
  const m=manifests["kairo-d300-ec-2026"];
  const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c.getContext("2d")};
  const png=c=>c.toDataURL().split(",")[1];
  function crop(p, source, area, x,y,w,h) {
    const [cx,cy,cw,ch]=area,s=Math.min(w/cw,h/ch),dx=(40+cx)*3,dy=(36+cy)*3;
    p.drawImage(source,dx-1.5*cw,dy-1.5*ch,3*cw,3*ch,x+(w-s*cw)/2,y+(h-s*ch)/2,cw*s,ch*s);
  }
  window.run=stage=>{
    const rows={panels:["hood","cab","doors","handles","frontFender","quarter","tailgate"],bumpers:["frontBumper","rearBumper","grille","lip","cooler","support"]};
    const cases=bodyCatalog.filter(v=>rows[stage].includes(v.slot));
    const sheet=canvas(5*245,Math.ceil(cases.length/5)*164);
    sheet.fillStyle="#192739";sheet.fillRect(0,0,sheet.canvas.width,sheet.canvas.height);
    sheet.imageSmoothingEnabled=false;sheet.font="13px monospace";
    const hashes=new Set(), duplicates=[];
    for(const [i,v] of cases.entries()){
      const body={[v.slot]:v.code},x=i%5*245,y=Math.floor(i/5)*164;
      const source=showcase(m,{body},false,3);
      crop(sheet,source,v.render.mount,x+3,y,238,134);
      sheet.fillStyle="#c6deed";sheet.fillText(v.slot+" / "+v.code,x+10,y+153);
      if(v.state!=="default") {
        const data=png(source);
        if(hashes.has(data)||data===png(showcase(m,{},false,3))) duplicates.push(v.id);
        hashes.add(data);
      }
    }
    const samples=new Set();
    if(stage==="bumpers") for(const [frontBumper] of slots.frontBumper.variants)
      for(const [rearBumper] of slots.rearBumper.variants)
        for(const [grille] of slots.grille.variants) {
          samples.add(png(vehicleBody(m,{body:{frontBumper,rearBumper,grille}},1)));
        }
    return {png:png(sheet.canvas),count:cases.length,duplicates,unique:samples.size};
  }
`, page=>page.evaluate(stage=>window.run(stage),stage));
writeFileSync("docs/kd300-modular-body/"+stage+".png", Buffer.from(run.png,"base64"));
console.log(stage, run.count,"selection crops",run.unique,"distinct bumper combinations",run.duplicates);
assert.deepEqual(run.duplicates,[]);
if(stage==="bumpers") assert.equal(run.unique,150);
