// QA fixtures only. No vehicle definitions, inventory rows or UI actions use them.
import { withWheelArt } from "./wheel-browser.mjs";
import { writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const result=await withWheelArt(`
  import { rimSelection } from "./src/game/domain/parts/wheels";
  import { slots } from "./src/game/domain/body/catalog";
  import { parseBody, resolveBody } from "./src/game/domain/body/fitment";
  import { manifests } from "./src/game/presentation/art/manifest";
  import { showcase, vehicleBody } from "./src/game/presentation/art/car";
  import { bodyTextureKey, wheelPlacement } from "./src/game/presentation/art/visualLayout";
  const m=manifests["kairo-d300-ec-2026"];
  const cases=[
    ["Factory",{}],
    ["Carbon hood · factory bumpers",{hood:"carbon"}],
    ["No front bumper · factory hood",{frontBumper:"removed"}],
    ["Factory nose · no step bumper",{rearBumper:"removed"}],
    ["Carbon doors · painted fenders",{doors:"carbon",handles:"flush"}],
    ["Wide panels · split rims",{quarter:"riveted",frontFender:"smooth",calipers:"yellow"},
      {rims:{rear:rimSelection("wheel_05","bronze","plus"),front:rimSelection("wheel_01","racing-silver")}}],
    ["Carbon tailgate · open bed",{tailgate:"carbon"}],
    ["Side outlet · separate skirt",{layout:"side",metal:"titanium",tip:"large",skirts:"street"}],
    ["Stripped cabin · exposed frame",{frontBumper:"removed",rearBumper:"removed",hood:"removed",tailgate:"removed",
      cab:"race",doors:"race",cage:"full",net:"red",interior:"stripped",bed:"stripped",chute:"single",bar:"extended",
      mirrors:"removed",frontFender:"cut",quarter:"cut",layout:"hood",metal:"heat",cell:"race",brace:"x"}],
    ["Masked aero · missing mounts",{frontBumper:"removed",lip:"carbon",canards:"carbon",rearBumper:"removed",diffuser:"carbon",
      hood:"removed",pins:"lock",tailgate:"removed",spoiler:"gt",cover:"flat",rollBar:"race",cell:"race"}],
    ["Twill · mixed materials",{cab:"carbon",doors:"matte",frontFender:"carbon",quarter:"carbon",hood:"twin",frontBumper:"carbon",
      mirrors:"carbon",trim:"carbon",rearBumper:"carbon",tailgate:"matte",cover:"carbon",skirts:"carbon",spoiler:"street"}],
    ["Scoop · race hardware",{frontBumper:"drag",rearBumper:"drag",hood:"scoop",pins:"lock",support:"red",layout:"dual",metal:"polished",
      glass:"race",net:"black",cage:"street",bed:"tubbed",chute:"dual",bar:"short",spoiler:"drag",skirts:"drag",tails:"led",roof:"lip"}],
  ];
  window.render=()=>{
    let draws=0;
    const sheet=document.createElement("canvas");
    sheet.width=1800;sheet.height=6*258;
    const ctx=sheet.getContext("2d");ctx.imageSmoothingEnabled=false;
    const native=document.createElement("canvas");native.width=3*341;native.height=cases.length*159;
    const simple=native.getContext("2d");
    for (const [i,[label,data,options]] of cases.entries()) {
      const body=parseBody(data,m.vehicleId);
      const look={...options,body};
      const state=resolveBody(look);
      if(i===9 && Object.keys(state.blocked).length!==10) throw Error("missing blocked mount");
      const x=(i%2)*900,y=Math.floor(i/2)*258;
      ctx.fillStyle=i%4===0||i%4===3?"#17283c":"#20354d";ctx.fillRect(x,y,900,258);
      ctx.font="bold 18px monospace";ctx.fillStyle="#74e7d6";ctx.fillText(String(i+1).padStart(2,"0")+"   "+label,x+40,y+33);
      for(const [column,heightMm] of [-45,0,30].entries()) {
        const view={...look,heightMm};
        if(bodyTextureKey(m,look)!==bodyTextureKey(m,view)) throw Error("height altered shell identity");
        for(const d of [1,2,3]) {
          const original=showcase(m,view,false,d,"garage");
          if(original.width!==341*d||original.height!==159*d)throw Error("incorrect projection");
          const pixels=original.getContext("2d");
          for(const axle of ["front","rear"]) {
            const a=wheelPlacement(m,axle);
            const [x0,y0]=[(a.x+40+16)*d,(117+a.y+16)*d];
            if(pixels.getImageData(x0,y0,1,1).data[3]!==255)throw Error("displaced wheel hub");
          }
          if(d===1) {
            simple.fillStyle=column===1?"#23405e":"#142136";simple.fillRect(column*341,i*159,341,159);
            simple.drawImage(original,column*341,i*159);
          }
          if(d===3 && column===1)ctx.drawImage(original,0,69,1023,333,x+109,y+33,682,222);
          draws++;
        }
      }
    }
    const exhaust=new Set();
    for(const [layout] of slots.layout.variants)for(const [metal] of slots.metal.variants)for(const [tip] of slots.tip.variants)
      exhaust.add(vehicleBody(m,{body:{layout,metal,tip}},2).toDataURL());
    return {draws,exhaust:exhaust.size,mixed:sheet.toDataURL().split(",")[1],simple:native.toDataURL().split(",")[1]};
  };
`,page=>page.evaluate(()=>window.render()));
for(const k of ["mixed","simple"])writeFileSync("docs/kd300-modular-body/"+k+".png",Buffer.from(result[k],"base64"));
console.log(result.draws+" mixed projections and "+result.exhaust+" distinct exhaust renders");
assert.equal(result.draws,108);
assert.equal(result.exhaust,150);
