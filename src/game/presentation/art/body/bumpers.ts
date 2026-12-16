import { alloy, ember, ice, ink, iron, pit, red, silver, steel, type Painter } from "./paint";

function radiator(p: Painter, x: number, y: number, width: number, height: number) {
  const { rect, line, b, bolt }=p;
  const edge=b.cooler==="bright"?ice:b.cooler==="dark"?steel:alloy;
  rect(ink,x-1,y-1,width+2,height+2);
  rect(b.cooler==="bright"?steel:pit,x,y,width,height);
  for(let i=0;i<height;i+=1.4) rect(edge,x+1,y+i,width-2,.55);
  for(const i of [x,x+width-2]) {
    rect(steel,i,y,2,height);rect(edge,i,y,1,height);bolt(i+1,y+height-1);
  }
  line(iron,x+width*.6,y,x+width*.6,y+height,.6);
}

function support(p:Painter, y:number) {
  const {b,rect,bolt}=p;
  const tube=b.support==="red";
  rect(ink,230,y-1,19,5);
  rect(tube?ember:iron,231,y,17,3);
  rect(tube?red:b.support==="alloy"?silver:steel,231,y,17);
  for(const x of [232,238,245]) {
    if(b.support==="alloy") rect(ink,x,y+1,3,1.5);
    else bolt(x,y+1);
  }
}

export function frontStructure(p: Painter) {
  const {b,c,rect,line,poly,bolt,carbon,cut,oval}=p;
  const open=b.frontBumper==="removed" || b.frontBumper==="drag";
  // Remove the stamped nose below the fixed lamp carrier. Both deletes and
  // street shells attach to this same frame. The arch is drawn afterwards.
  cut(225,46,232,39,248,38,253,40,253,69,227,69);
  poly(ink,222,48,232,39,246,39,242,48,233,56,231,65,222,65);
  rect(iron,222,60,19,5);rect(steel,225,60,15);
  for(const x of [230,236]) {
    rect(pit,x,44,3,17);line(alloy,x,46,x,60);bolt(x+1,62);
  }
  support(p,44);
  radiator(p,234,49,12,10);
  line(iron,233,52,229,56,3);line(alloy,233,52,229,56);
  rect(iron,244,57,4,4);rect(silver,244,57,3);rect(ember,246,58,2,2);
  if (open) {
    if (b.frontBumper==="drag") {
      poly(ink,225,47,232,44,234,60,245,61,250,58,252,64,246,67,226,67);
      poly(c.mid,227,47,231,46,233,62,246,63,250,60,250,64,228,66);
      line(c.hi,233,62,246,63);rect(red,231,65,17);
      for(const x of [231,238,246]) bolt(x,64);
    } else {
      rect(ink,237,61,6,3);rect(alloy,238,61,5);bolt(241,62);
    }
    return;
  }
  poly(ink,221,48,234,39,246,40,251,45,250,55,253,61,251,66,225,68);
  const face=[224,48,236,40,246,42,250,46,249,55,251,62,248,65,226,66];
  if(b.frontBumper==="carbon") carbon(false,...face);
  else {
    poly(c.mid,...face);poly(c.bright,229,46,237,41,247,43,250,47,241,46,233,53);
    poly(c.shade,230,57,238,54,248,58,251,62,230,65);
  }
  line(silver,232,45,248,47,.6);
  poly(ink,232,48,248,49,245,58,238,58);
  for(let i=0;i<4;i++) line(iron,236+i,50+i*1.5,246-i,50+i*1.5,.6);
  oval(steel,242,54,2.5,2);oval(silver,242,54,1.4);rect(ice,241,53,1);
  poly(ink,231,63,244,59,251,57,249,62,237,64);line(alloy,233,63,248,59,.5);
  rect(ink,227,65,25,2);rect(b.frontBumper==="carbon"?alloy:c.hi,230,65,20);
}

export function noseTrim(p: Painter) {
  const {b,rect,line,poly,carbon,c,bolt}=p;
  if (b.frontBumper!=="removed" && b.frontBumper!=="drag") {
    if(b.cooler!=="stock") radiator(p,231,59,13,4);
    if(b.support!=="stock") support(p,45);
  }
  if (b.grille!=="stock") {
    const outline=[244,42,250,42,252,45,251,54,246,57,245,49,240,46];
    poly(ink,...outline);
    if (b.grille==="carbon") carbon(false,...outline);
    if (b.grille==="removed") {
      rect(iron,246,44,3,11);line(alloy,246,44,246,53);
      bolt(247,46);bolt(247,53);
      for(let y=47;y<53;y+=1.5) rect(steel,249,y,2,.6);
    } else if(b.grille==="drag") {
      line(steel,244,44,251,44);line(silver,248,45,247,54);bolt(248,52);
    } else {
      rect(pit,247,45,4,8);
      for(let y=45;y<54;y+=2) {
        if(b.grille==="mesh") {
          for(let x=246;x<=250;x+=2) rect(alloy,x+(y%4===1?0:1),y,.9,1);
        } else rect(b.grille==="black"?iron:steel,246,y,5,1);
      }
    }
  }
  if (b.lip==="none") return;
  const end=b.lip==="drag"?263:b.lip==="carbon"?258:b.lip==="plus"?251:254;
  const low=b.lip==="plus"?68:70;
  poly(ink,228,65,246,65,end,low-2,end,low,227,low);
  if (b.lip==="carbon") carbon(false,229,66,247,66,end-1,68,232,69);
  else line(b.lip==="drag"?red:c.bright,229,66,end-1,low-2);
  if(b.lip==="drag") {
    line(steel,248,60,258,68);bolt(258,68);
  }
}

export function rearStructure(p: Painter) {
  const {b,c,cut,poly,line,rect,bolt,carbon}=p;
  cut(-2,51,9,51,17,57,36,61,37,69,-2,69);
  line(ink,3,50,15,57,2);line(iron,16,58,36,61,2);
  poly(ink,10,55,32,59,37,60,36,66,12,62);
  line(steel,12,56,35,61);line(iron,10,60,30,64,2);
  for (const x of [10,19,27]) {
    const y=55+(x-10)*.22;
    rect(iron,x,y,4,7);rect(alloy,x,y,3);bolt(x+1,y+3);
  }
  if (b.rearBumper==="removed") return;
  if (b.rearBumper==="drag") {
    line(ink,2,55,29,61,4);line(steel,2,56,29,62,2);line(ice,3,56,28,62,.5);
    rect(ember,3,57,5,2);bolt(11,59);return;
  }
  poly(ink,0,51,10,51,17,57,37,61,37,68,7,66,-1,62);
  const shape=[1,52,9,52,16,58,35,62,35,67,7,65,0,61];
  if(b.rearBumper==="carbon") carbon(false,...shape);
  else {
    poly(c.mid,...shape);poly(c.base,1,53,8,53,14,59,34,63,21,64,1,60);
    line(c.hi,2,53,8,53);line(c.lit,9,54,16,59);
  }
  poly(ink,1,56,8,56,12,60,3,60);rect(ember,2,57,6,2);rect(red,2,57,5);
  line(ink,4,62,28,66,2);line(alloy,5,62,26,65,.6);
  for (const x of [14,17,20]) line(iron,x,61,x+1,63,.6);
}
