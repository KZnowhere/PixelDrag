import { alloy, ember, ice, ink, iron, pit, red, silver, steel, type Painter } from "./paint";

export function lighting(p:Painter) {
  const {b,oval,rect,line,poly}=p;
  if(b.headlights!=="stock") {
    const smoke=b.headlights==="smoked", clear=b.headlights==="clear";
    poly(ink,227,33,239,33,246,35,249,40,246,44,235,43);
    poly(smoke?iron:clear?alloy:pit,230,34,239,34,246,36,247,41,237,42);
    for(const x of [237,243]) {
      oval(ink,x,38,2.8);oval(smoke?steel:ice,x,38,2);
      oval(smoke?pit:clear?"#80c5ff":iron,x,38,1.4);
      rect(smoke?steel:ice,x,37);
    }
    line(smoke?steel:ice,236,42,246,42,.8);line(smoke?steel:ice,230,34,236,42,.8);
    if(clear) rect(ice,232,34,9);
  }
  if(b.tails!=="stock") {
    const led=b.tails==="led", clear=b.tails==="clear";
    poly(ink,3,25,13,25,10,35,11,38,8,48,3,48);
    for(const y of [26,38]) {
      poly(clear?silver:pit,4,y,y===26?12:10,y,8,y+8,4,y+8);
      if(led) {
        for(let i=0;i<4;i++) {rect(red,4,y+2*i,6-i*.7,1.3);rect("#ffbb9b",4,y+2*i,2,.6);}
      } else {
        rect(clear?ice:steel,4,y,2,7);rect(clear?red:ember,6,y+2,2,4);
      }
    }
    rect(clear?"#ffab42":alloy,4,35,5);
  }
  if(b.fogs!=="stock" && !["removed","drag"].includes(b.frontBumper)) {
    poly(ink,236,49,247,50,245,57,239,57);
    if(b.fogs==="smoked") { oval(steel,242,54,2.6);oval(pit,242,54,1.8);rect(alloy,241,53); }
    else if(b.fogs==="duct") {
      oval(steel,242,53,3.3);oval(ink,242,53,2.5);
      line(alloy,240,55,244,55,.6);rect(iron,242,51,1,4);
    } else for(let i=0;i<3;i++) line(iron,239,51+i*2,245,51+i*2,.6);
  }
}

export function attachments(p:Painter) {
  const {b,rect,line,oval,poly,carbon,bolt}=p;
  for(const front of [true,false]) {
    const code=front?b.frontHook:b.rearHook;
    if(code==="none") continue;
    const x=front?248:6,y=front?60:63, z=x+(front?5:-5);
    const color=code==="red"?red:code==="black"?iron:"#8b84ff";
    rect(ink,Math.min(x,z),y-2,9,4);rect(color,Math.min(x,z),y-1,7,2);
    bolt(x,y);oval(ink,z,y,3.9);oval(color,z,y,3.2);oval(ink,z,y,1.7);
    rect(code==="titanium"?"#80dfff":silver,z-1,y-3,2);
  }
  if(b.pins==="lock") for(const [x,y] of [[200,26],[233,31]]) {
    oval(ink,x,y,2.5,1.6);oval(silver,x,y,1.7,1);rect(iron,x,y-1,1,2);
    line(alloy,x,y,x+4,y+2,.6);
  }
  if(b.canards==="carbon") for(const y of [54,58]) {
    poly(ink,231,y,249,y+2,253,y+5,240,y+4);
    carbon(false,232,y,249,y+2,251,y+4,240,y+3);bolt(238,y+2);
  }
  if(b.diffuser!=="none") {
    const race=b.diffuser==="race";
    poly(ink,-4,61,10,64,30,65,31,68,6,69,-5,65);
    if(b.diffuser==="carbon") carbon(false,-4,62,24,65,26,67,3,67);
    else line(race?red:steel,-4,63,24,67,1.5);
    for(let x=0;x<20;x+=race?4:7) {
      poly(pit,x,63,x+4,66,x+4,69,x,68);line(alloy,x,64,x,68,.7);
    }
  }
}

export function loadBox(p:Painter) {
  const {b,c,rect,line,poly,carbon,bolt,oval}=p;
  if (b.bed!=="stock") {
    const tubs=b.bed==="tubbed";
    poly(ink,5,21,13,17,93,17,95,24,8,24);
    for(let i=0;i<3;i++) line(i===1?steel:iron,12-i*2,18+i*2,91,18+i*2);
    for(let i=16;i<94;i+=10) bolt(i,23);
    if(tubs) {
      oval(ink,59,20,18,9);oval(steel,59,20,17,8);oval(iron,60,21,15,7);
      line(alloy,52,13,65,13);rect(ink,36,21,44,3);rect(steel,36,21,44);
    }
  }
  if(b.rollBar!=="none") {
    for(const [x,z] of [[62,84],[68,90],[88,90]]) {
      line(ink,x,20,z,3,4);line(b.rollBar==="race"?red:steel,x+1,21,z+1,4,2);
      line(silver,x,20,z,3,.6);
    }
    rect(ink,84,2,9,4);rect(alloy,85,2,7);
    if(b.rollBar==="race") line(red,62,20,78,15,1.5);
  }
  if(b.brace!=="none") {
    line(ink,18,20,82,11,3);line(alloy,18,20,82,11,1.5);
    line(steel,82,11,89,20,2);
    if(b.brace==="x") {line(ink,23,11,74,20,3);line(red,23,11,74,20,1.6);line(steel,23,11,17,20,2);}
    for(const x of [18,74,89]) bolt(x,21);
  }
  if(b.cell==="race") {
    rect(ink,30,12,19,10);rect(ember,31,13,17,7);rect(red,31,13,17);
    for(const x of [33,44]) {rect(steel,x,12,2,9);rect(silver,x,13,1,7);}
    rect(ink,36,10,6,2);rect(alloy,37,10,4);line(iron,49,15,56,20,2);
  }
  if (b.cover==="flat" || b.cover==="carbon") {
    rect(ink,4,17,91,6);
    if(b.cover==="carbon") carbon(false,6,17,92,17,94,22,5,22);
    else {rect(alloy,5,18,89,3);rect(silver,6,18,87);rect(steel,7,20,85);}
    for(let x=10;x<93;x+=14) bolt(x,20);
  }
  if(b.spoiler==="street") {
    for(const x of [7,19]) {rect(ink,x,14,3,8);rect(steel,x,14,1,7);}
    poly(ink,-2,9,8,11,28,11,25,15,-2,14);line(c.hi,0,11,25,12,1.5);rect(red,4,13,10);
  }
  if(b.spoiler==="drag") {
    poly(ink,-19,11,3,16,20,20,11,23,-18,17);
    carbon(false,-18,12,10,19,14,22,-18,16);line(steel,-10,17,8,24);rect(red,-19,10,2,7);
  }
  if(b.bar==="short") {
    for(const [x,y] of [[10,60],[21,66]]) {line(ink,-11,74,x,y,3);line(alloy,-10,74,x,y);}
    oval(ink,-10,75,3);oval(steel,-10,75,1.4);
  }
  if(b.chute==="dual") {
    for(const y of [30,43]) {
      line(ink,-6,y+4,4,51,3);line(alloy,-6,y+4,4,51);
      rect(ink,-18,y,15,13);rect(iron,-17,y+1,13,11);
      line(steel,-16,y+2,-6,y+10);line(steel,-16,y+10,-6,y+2);
      rect("#ffb047",-12,y+5,3,3);line(red,-18,y+7,-21,y+12);
    }
  }
}
