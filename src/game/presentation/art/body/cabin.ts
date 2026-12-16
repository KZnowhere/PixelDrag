import { alloy, ember, ice, ink, iron, pit, red, silver, steel, type Painter } from "./paint";

export function windows(p:Painter) {
  const {b,rect,poly,line,oval,bolt,carbon,c}=p;
  const redraw=b.interior!=="stock" || b.cage!=="none" || b.net!=="none" ||
    b.glass!=="clear" || b.mirrors!=="stock" || b.trim!=="stock";
  if(!redraw) return;
  // Cover stock mirror, then build the inside from the seat outward.
  if (b.doors==="stock") poly(c.lit,164,24,181,24,180,27,166,29);
  const rear=[104,17,106,8,109,6,123,6,123,22,107,19];
  const pane=[129,6,149,6,159,7,165,10,180,21,180,25,129,22];
  poly(pit,...rear);poly(pit,...pane);
  for(const x of [110,114,118]) line(iron,x,8,x-2,17);
  const stripped=b.interior==="stripped", sport=b.interior==="sport";
  if(stripped) {
    for(let i=0;i<6;i++) line(steel,145+3*i,19,146+3*i,22);
    line(alloy,146,21,161,14);rect(ember,151,19,7,2);
  }
  poly(ink,131,22,132,14,135,12,135,9,141,9,142,12,141,15,146,22);
  line(sport?red:stripped?alloy:steel,134,13,137,10,2);
  line(sport?ember:iron,137,10,140,10,2);
  line(sport?red:stripped?red:steel,140,15,144,21,1.5);
  if(sport) { rect("#ffa549",136,14,1.5,7);rect(ember,139,15,2,6); }
  if(stripped) line(silver,132,16,140,21);
  line(steel,162,22,165,18,1.5);line(ink,163,22,166,18);
  if (b.cage!=="none") {
    for (const [x,z] of [[108,121],[132,151]]) {
      line(steel,x,8,z,20,1.8);line(silver,x,8,z,20,.6);
      line(iron,z,8,x,20,2);line(alloy,z,8,x,20);
    }
    if(b.cage==="full") {
      line(ember,130,7,155,8,2);line(red,131,7,155,8);
      line(red,155,8,172,22,2);line(red,132,7,132,21,1.5);
      line(ember,155,8,155,22,2);line(red,153,21,167,18);
    }
  }
  if (b.net!=="none") {
    const thread=b.net==="red"?red:"#050a13";
    for(let x=133;x<=154;x+=3) line(thread,x,9,x,21,1.25);
    for(let y=9;y<=21;y+=3) line(thread,132,y,154,y,1.25);
    rect(silver,151,9,2);
  }
  const tint={clear:"#91c4ed23",light:"#4770a568",dark:"#040b1cb8",race:"#a6bec737"}[b.glass];
  poly(tint,...pane);poly(tint,...rear);
  poly("#91bceb43",148,7,156,8,144,22,136,21);
  line("#c1e8ff85",157,8,145,22,.6);line("#a3c8e561",116,7,108,18);
  if(b.glass==="race") {
    rect(steel,145,12,12,8);rect(iron,146,13,10,6);
    rect(alloy,151,13,4,6);rect(ink,152,14,2,4);
    for(let x=130;x<=163;x+=6) bolt(x,22);
  }
  if(b.trim==="carbon") carbon(false,123,5,128,5,129,24,123,23);
  if(b.trim==="chrome") {rect(silver,124,5,3,18);line(ice,128,5,155,6,.6);}
  line(b.trim==="chrome"?ice:b.trim==="carbon"?steel:iron,128,23,180,26);
  if(b.mirrors==="removed") { poly(ink,173,24,178,21,180,25);bolt(177,24);return; }
  const small=b.mirrors==="compact";
  line(ink,167,25,174,21,2);
  if(small) {
    poly(ink,161,18,171,18,173,21,165,22);line(alloy,163,19,170,19);
    rect(steel,165,20,6);return;
  }
  oval(ink,173,20,6,4.6);
  if (b.mirrors==="carbon") carbon(false,169,17,175,17,179,19,178,23,168,23);
  else oval(iron,173,20,5,3.5);
  line(b.mirrors==="carbon"?steel:alloy,169,17,175,17);rect(ice,175,21,3);
}

export function sideEquipment(p:Painter) {
  const {b,rect,line,poly,c,carbon,bolt,cut}=p;
  if (b.skirts!=="none") {
    const h=b.skirts==="plus"?67:b.skirts==="drag"?71:69;
    poly(ink,80,64,174,63,181,60,184,62,184,h,80,h);
    const skin=[81,64,174,64,182,61,182,h-1,81,h-1];
    if(b.skirts==="carbon") carbon(false,...skin);
    else poly(c.mid,...skin);
    line(b.skirts==="carbon"?alloy:c.hi,82,64,175,64,.7);
    line(b.skirts==="drag"?red:steel,81,h-1,182,h-1);
    if (b.skirts==="drag") for(let x=88;x<182;x+=9) bolt(x,67);
    if (b.skirts==="street") poly(iron,156,68,176,64,180,64,178,67);
  } else if (b.steps!=="none") {
    for(const x of [105,163]) rect(iron,x,66,4,5);
    const sport=b.steps==="sport";
    rect(ink,95,69,83,4);rect(sport?iron:steel,96,69,81,2);
    rect(sport?red:silver,97,71,79);
    for(let x=99;x<175;x+=4) rect(sport?alloy:iron,x,69,2);
  }
  if (b.mudguards==="removed") {
    for(const x of [58,208]) {
      cut(x-25,63,x-21,61,x-20,70,x-25,70);
      line(ink,x-26,62,x-22,60,1.5);bolt(x-24,61);
    }
  }
  if(b.accents==="carbon") {
    carbon(false,101,43,178,46,176,51,102,47);
    line(steel,103,47,175,51,.5);
  }
  if(b.vents==="slats") {
    poly(ink,185,35,198,36,194,42,185,43);
    for(let i=0;i<3;i++) line(alloy,187,36+2*i,196-i,37+2*i,.7);
  }
  if(b.roof==="lip") {poly(ink,91,1,104,0,111,1,98,4);rect(c.hi,93,1,12);}
  if(b.roof==="spoiler") {
    poly(ink,83,-3,106,-2,110,1,99,3,85,1);
    carbon(false,84,-2,105,-1,107,1,89,1);rect(red,85,0,6);
  }
  if(b.roof==="scoop") {
    poly(ink,117,0,130,-6,144,-5,146,1);poly(c.mid,120,0,131,-5,139,-4,141,0);
    rect(steel,140,-4,4);line(c.hi,122,-1,131,-5);
  }
  if(b.antenna==="race") {
    rect(ink,110,-2,5,3);line(steel,112,-1,103,-10,.7);rect(red,102,-10,2);
  }
}
