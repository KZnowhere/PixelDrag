import { alloy, ember, ice, ink, iron, pit, red, silver, steel, type Painter } from "./paint";

function bay(p: Painter) {
  const {poly,rect,line,oval,bolt}=p;
  // Fixed scuttle, intake manifold, charge tube, clamps and turbine housing
  // remain under the detachable top skin.
  poly(ink,186,25,193,22,220,28,239,30,244,34,225,37,191,32);
  poly(iron,189,26,198,23,228,29,240,32,232,35,193,30);
  rect(ink,194,22,15,7);rect(steel,195,22,12,2);
  for(let i=0;i<6;i++) {
    rect(iron,195+i*2,23,1,5);rect(alloy,195+i*2,22,1);
  }
  poly(pit,206,27,210,20,224,22,229,30,223,33,209,30);
  line(alloy,211,21,223,23,2);line(silver,211,21,223,23,.6);
  for(const x of [211,214,217,220]) line(steel,x,24,x-1,30,1.5);
  oval(ink,229,28,5.7);oval(alloy,229,28,4.6);oval(steel,229,28,3.8);
  oval(ink,229,28,2.6);oval(iron,229,28,1.6);rect(silver,229,28);
  line(ink,198,26,218,26,4);line(alloy,198,26,218,26,2.5);
  line(ice,198,26,218,26,.7);line(silver,218,26,224,30,2);
  for(const x of [200,202,216,218]) rect(x%4===0?red:ember,x,25.5,1,4);
  rect(ink,234,29,5,5);rect("#ffc855",234,29,4);
  line(steel,190,29,234,35,1.5);
  for(const x of [194,204,225,235]) bolt(x,30+(x-194)*.13);
}

export function hoodPanel(p:Painter) {
  const {b,c,cut,poly,carbon,rect,line,bolt}=p;
  if(b.hood==="stock") return;
  cut(186,20,247,22,246,36,229,34,200,30,189,27);
  if (b.hood==="removed") { bay(p); return; }
  const high=b.hood==="cowl", scoop=b.hood==="scoop";
  const edge=[188,22,207,23,229,27,239,30,246,34,239,35,201,30,188,26];
  poly(ink,187,22,207,22,230,26,240,29,247,35,238,36,201,31,188,27);
  if (high) {
    poly(c.mid,...edge);
    poly(ink,192,23,194,17,213,18,232,27,237,32,203,29);
    poly(c.base,194,23,195,18,212,19,233,29,205,26);
    poly(c.shade,195,23,221,25,232,30,204,28);
    line(c.hi,195,18,212,19);line(c.lit,212,19,232,28);
    rect(pit,193,19,2,4);
  } else carbon(b.hood==="matte",...edge);
  line(b.hood==="matte"?steel:alloy,202,30,235,34,.5);
  if(scoop) {
    poly(ink,193,24,206,16,222,17,226,27);
    carbon(false,196,24,207,17,219,18,223,26);
    poly(ink,216,18,222,18,225,25,218,24);
    line(steel,217,19,222,19);line(alloy,219,24,224,25);
    for(const x of [217,219,221]) line(iron,x,20,x+1,23,.5);
  }
  if (b.hood==="single" || b.hood==="twin") {
    for(const x of b.hood==="single"?[206]:[197,215]) {
      const y=24+(x-197)*.15;
      poly(ink,x,y,x+12,y+1,x+9,y+5,x+3,y+4);
      line(silver,x,y,x+12,y+1,.7);
      for(const i of [2,5,8]) line(steel,x+i,y+1,x+i+2,y+3,.7);
      line(iron,x+2,y+4,x+9,y+5);
    }
  }
  if(b.hood==="single") bolt(229,31);
}
export function sidePanels(p:Painter) {
  const {c,b,rect,line,poly,bolt,carbon,cut}=p;
  for (const front of [false,true]) {
    const code=front?b.doors:b.cab;
    if(code==="stock") continue;
    const x=front?126:99, z=front?179:124, y=front?25:23, w=z-x;
    const skin=front?[126,24,181,27,182,34,179,59,177,62,126,62]:[99,22,124,24,124,62,100,61];
    cut(...skin);
    poly(c.deep,...skin);
    if (code==="carbon" || code==="matte") {
      carbon(code==="matte",...skin);
      poly("#09132a60",x,44,z,48,z-2,60,x,57);
      line(code==="matte"?iron:steel,x+1,53,z-5,57,.65);
      line(code==="matte"?steel:alloy,x+1,y+4,z,y+7,.55);
    } else if(code==="race") {
      poly(steel,...skin);
      poly(iron,x+1,y+2,z-1,y+4,z-2,60,x+1,60);
      poly(pit,x+3,y+6,z-3,y+8,z-6,56,x+4,54);
      line(steel,x+4,y+7,z-4,55,2);
      line(alloy,x+4,y+7,z-4,55,.6);
      for(let i=2;i<w-1;i+=6) {
        bolt(x+i,y+2+i*2/w);bolt(x+i,59);
      }
      for(let i=0;i<(front?4:2);i++) rect(ink,x+5+i*5,44,2,7);
      if (front) rect(red,156,37,13,2);
    } else {
      poly(c.base,...skin);poly(c.bright,x,y,z,y+3,z,33,x,31);
      poly(c.satin,x,34,z+1,37,z-2,60,x,60);
      poly(c.mid,x,44,z,47,z-2,60,x,60);
      line(c.hi,x,y+2,z,y+5);line(c.shade,x,58,z-2,60,2);
    }
    line(c.seam,x-1,y,x-1,62);line(c.seam,x,62,z-2,62);
    if(front) {
      line(c.seam,182,27,183,34,.7);line(c.deep,183,34,180,60,.7);
      line(ink,180,60,177,63,.6);
    }
  }
  if (b.handles!=="stock" || b.doors!=="stock") {
    const flush=b.handles==="flush";
    if(b.doors==="stock") p.oval(c.shade,135,31,flush?4.5:6.5,2.3);
    rect(ink,129,30,flush?8:12,flush?1.5:3);
    rect(b.handles==="black"?iron:flush?steel:silver,130,30,flush?5:9,1);
    if (!flush) { rect(b.handles==="black"?steel:ice,130,29.5,7,.6);bolt(139,31); }
  }
}

export function fenderSkin(p: Painter) {
  const {b,c,poly,carbon,line,rect}=p;
  if(b.quarter==="carbon") {
    carbon(false,12,24,94,24,94,65,37,65,14,57,10,46);
    line(silver,13,25,92,25,.6);line(iron,12,46,91,53,2);
    rect(ink,80,31,10,8);rect(steel,81,32,8,6);rect(pit,82,33,7,5);
  }
  if(b.frontFender==="carbon" || b.frontFender==="vented") {
    const shape=[184,28,203,31,231,34,236,43,223,52,185,62,181,59];
    if (b.frontFender==="carbon") carbon(false,...shape);
    else {
      poly(c.base,...shape);line(c.bright,184,29,226,35,1.4);
      poly(ink,185,32,202,34,195,41,186,42);
      for(const x of [187,191,195]) line(alloy,x,34,x-1,40);
    }
    line(c.seam,184,27,182,55,.6);
  }
}

export function arch(p:Painter, x:number, y:number) {
  const { b,c,ctx,oval,line,rect,bolt }=p;
  const code=x<100?b.quarter:b.frontFender;
  const wide=code==="smooth" || code==="riveted", cut=code==="cut";
  const radius=wide?28:cut?26:25;
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.rect(-29,-31,59,33);ctx.clip();
  oval(ink,0,0,radius,radius-1);
  if(cut) {
    oval(iron,0,0,25,24);oval(ink,0,1,24,23);
    for(const side of [-1,1]) {
      line(iron,side*13,-18,side*19,-6,2);bolt(side*16,-13);
    }
    line(steel,-8,-20,8,-20,1.5);
    line(ember,-6,-19,7,-19);
  } else {
    const carbon=code==="carbon", studs=code==="riveted";
    oval(studs?steel:carbon?alloy:c.bright,0,0,radius-1,radius-2);
    oval(studs?iron:carbon?pit:c.base,0,1,radius-2,radius-2);
    oval(studs?pit:carbon?iron:c.shade,0,1,22,22);
    for(let j=1;j<104;j++) {
      const a=Math.PI*j/104,r=radius-3;
      rect(carbon?steel:studs?alloy:c.hi,r*Math.cos(a),-r*Math.sin(a),1,.65);
      if(carbon) line(j%2?iron:steel,22*Math.cos(a),-22*Math.sin(a),23*Math.cos(a+.04),-23*Math.sin(a+.04),.6);
      if(studs && j%10===0) bolt(24*Math.cos(a),-24*Math.sin(a));
    }
    oval(ink,0,0,20,20);
  }
  ctx.globalCompositeOperation="destination-out";
  oval(ink,0,0,16);
  ctx.restore();
}
export function tailPanel(p:Painter) {
  const {b,c,cut,poly,rect,line,carbon,bolt}=p;
  if(b.tailgate==="stock") return;
  cut(1,20,16,20,23,30,19,49,12,54,2,52);
  // Inner side return, ribbed floor and latch flange. Lamps stay on the posts.
  poly(ink,4,24,20,23,27,31,23,50,11,55,4,52);
  poly(pit,6,26,20,26,25,33,22,48,6,48);
  for(let x=9;x<24;x+=3) line(iron,x,27,x-2,45,1.4);
  for(let i=0;i<4;i++) line(i===0?alloy:steel,4,46+i*2,23,44+i*2);
  rect(steel,15,33,2,4);bolt(16,34);
  if (b.tailgate==="removed") {
    line(steel,18,21,25,31);rect(iron,16,21,6,3);return;
  }
  const skin=[4,21,21,22,28,31,23,53,14,57,4,53];
  if(b.tailgate==="carbon" || b.tailgate==="matte") {
    carbon(b.tailgate==="matte",...skin);
    line(b.tailgate==="matte"?iron:alloy,4,25,22,26);
    line(iron,15,49,22,48);
  } else if(b.tailgate==="light") {
    poly(iron,...skin);
    for(const y of [28,34,40,46]) {line(steel,10,y,23,y+1,2);bolt(20,y+1);}
    line(alloy,13,23,21,49);
  } else {
    poly(c.satin,...skin);rect(c.lit,5,23,16,4);line(c.bright,11,30,25,31);
    line(c.mid,11,49,23,47,2);
  }
  line(c.seam,21,23,27,31,.6);line(c.seam,27,31,23,52,.6);
  rect(ink,4,21,17,2);rect(steel,6,21,15);
}
