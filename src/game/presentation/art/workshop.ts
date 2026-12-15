import { brush, random, surface } from "./pixels";
type Pen = ReturnType<typeof brush>;
const navy="#080f24", trim="#243553", steel="#526992", cyan="#7ffaff";

// Bay doors face a waterfront. The two buildings are on opposite sides of the inlet.
function harbor(p:Pen, sunset:boolean) {
  const {gradient,glow,oval,line,poly,rect}=p, rng=random(sunset?118:91);
  const sun=sunset?615:534;
  const dusk=sunset?"#ff9766":"#4ffaff";
  gradient(0,245,...(sunset?["#1a2260","#734996","#ef6d78","#ffaf69","#ffe594"]:
    ["#0b0e30","#1b326c","#24609c","#32a6c9","#97f5ef"]));
  glow(sun,142,182,dusk+"b8");
  for(let i=0;i<182;i++)rect("#e4fbffab",rng(880),rng(128),i%5?1:2);
  const radius=sunset?49:27;
  for(let i=-radius;i<=radius;i++){
    if(sunset&&i>8&&(i+6)%10<3)continue;
    const x=Math.round(Math.sqrt(radius**2-i*i));
    rect(sunset?"#fff4b0":"#dbffff",sun-x,140+i,x*2);
  }
  glow(sun,149,radius*1.65,"#ffedc951");
  for(let i=0;i<50;i++){
    const x=rng(880),y=rng(126)+58;
    for(let k=0;k<4;k++)rect(sunset?"#ffdba043":"#9ae4fe22",x-rng(28),y+rng(7),6+rng(74),1+rng(2));
  }
  for(let x=-35;x<980;x+=70){
    const y=159+rng(61);
    poly(sunset?"#81386463":"#2458897e",x-90,236,x,y,x+36,y+15,x+83,236);
  }
  // Recessed window rows and rooftop water tanks.
  for(let pass=0;pass<2;pass++){
    const tone=(sunset?["#774069","#302655"]:["#215184","#132d58"])[pass];
    for(let x=0;x<880;){
      const w=9+Math.floor(rng(30)),y=Math.floor(205-rng(113)*(Math.abs(sun-x)<73 ? .38 : 1)+pass*23);
      rect(tone,x,y,w,245-y);
      rect(tone,x+3,y-5,w-7,6);
      rect("#0814274d",x+w*.7,y,w*.3,244-y);
      rect(dusk+"72",x+(x<sun?w-2:0),y,2,229-y);
      if(rng()>.61){
        rect(tone,x+5,y-19,1,18);
        rect("#ff5378",x+5,y-20,2,2);
        glow(x+5,y-20,6,"#ff57687f");
      }
      for(let i=x+3;i<x+w-3;i+=5)for(let j=y+5;j<227;j+=6)
        if(rng()>.45)rect(rng()>.8?"#ffd795c2":"#89c8ff55",i,j,3,2);
      x+=w+2;
    }
  }
  gradient(230,52,sunset?"#ae6484":"#346896","#182346");
  for(let i=0;i<630;i++){
    const y=rng(47);
    rect(i%3?"#fae3c534":"#8ac2ff48",rng(879),231+y,rng(16)+1);
    if(i<130)rect(dusk+"59",sun+(rng(2)-1)*(42+y),232+y,rng(34)+3);
  }
  // Cable-stayed viaduct and approach lights.
  for(const x of [310,704]){
    for(let j=0;j<7;j++)for(const sign of [-1,1]){
      line(trim,x,117+j*8,x+sign*(145-j*18),214,2);
      line("#e7ad94a9",x+1,116+j*8,x+sign*(145-j*18),213);
    }
    rect("#172041",x-4,105,10,139);rect("#9082a0",x+4,107,2,113);
    rect("#ff6986",x-4,104,10,3);glow(x,105,12,"#ff557ec4");
  }
  rect("#152140",0,215,880,8);
  for(let x=0;x<880;x+=16){rect("#ffe3b0",x,213,4,2);glow(x,214,8,"#ff98417f");}
  glow(sun,226,175,dusk+"40",35);
  if(sunset)oval("#fff4c0",sun-21,113,2);
}
function showroom(p:Pen){
  const {rect,poly,line,glow,gradient}=p;
  harbor(p,true);
  for(let x=0;x<900;x+=110){
    poly("#ffedf010",x+26,51,x+66,51,x+4,274,x-36,274);
    rect("#0f1735",x-4,37,8,242);rect("#ffc7a47a",x+3,38,2,234);
  }
  rect(navy,0,89,880,5);rect("#f6d1cd76",0,94,880);
  rect(navy,0,269,880,16);rect("#f9a271",0,269,880,2);
  for(const x of [78,782]){
    rect(navy,x-21,40,42,246);
    rect("#24304f",x-19,55,34,220);rect("#503b58",x+8,56,8,219);
    rect("#ffe5c1",x-18,62,2,204);glow(x-17,190,19,"#ffc47b80",170);
    rect(navy,x-24,250,48,36);rect(steel,x-23,250,45,2);
  }
  gradient(0,61,"#141936","#303453","#090d25");
  for(let x=-352;x<1200;x+=118)line(navy,x,0,x+(440-x)*.25,60,4);
  for(const y of [10,33,51]){
    const dx=(y-10)*2.6;
    rect(navy,60+dx,y,760-dx*2,6);
    rect("#ffddb6",65+dx,y+2,750-dx*2,2);
    glow(440,y+1,388-dx,"#ffcede55",14);
  }
  for(const x of [132,276,604,748]){
    poly("#ffedd41c",x-7,60,x+7,60,x+91,281,x-91,281);
    rect("#ffffed",x-12,59,24,4);glow(x,62,62,"#ffe9c6ba",55);
  }
}
function tools({rect,line,oval,poly,glow}:Pen) {
  const rng=random(874);
  for(const x of [13,716]){
    rect(navy,x-3,100,155,95);rect(trim,x,103,149,89);
    for(let a=4;a<145;a+=6)for(let j=107;j<193;j+=6)rect("#111d38",x+a,j,2,2);
    for(let i=0;i<10;i++){
      const a=x+9+i*14, y=116+rng(8),len=26+rng(21);
      if(i<5){
        oval(steel,a,y,5);rect(trim,a-2,y-6,5,6);
        line("#b5cce2",a-1,y+4,a-1,y+len,3);line(steel,a+1,y+4,a+1,y+len);
        oval("#8096b4",a,y+len,4);oval(navy,a,y+len,2);
      }else{
        rect(steel,a,y,3,len);rect("#a6b6d8",a,y,1,len);
        rect(navy,a-3,y+len-13,9,22);rect(i%2?"#ff4d49":"#299ccc",a-2,y+len-12,7,19);
        rect("#e8c7bb88",a-2,y+len-11,2,17);
      }
    }
    rect(steel,x,100,149,3);rect(navy,x,99,149,2);
  }
  // Roll-away cabinet, work surface and chemical bottles.
  rect(navy,21,207,104,74);rect("#c9284a",25,209,97,69);
  for(let y=213;y<276;y+=11){
    rect("#7b1f41",29,y,87,9);rect("#b32a46",30,y,85,7);
    rect("#ff6564",32,y,81,2);rect("#ffcab6",42,y,62);
  }
  for(const x of [29,105])oval(navy,x,283,5);
  rect(navy,12,200,187,9);rect("#9ab7d4",13,200,185,3);
  for(let x=96;x<160;x+=15){
    rect(navy,x,180,11,20);rect(x%2?"#ee434d":"#246bb2",x+1,182,9,16);
    rect("#bdc9dd",x+2,186,7,6);rect("#cedef3",x+3,177,5,4);
  }
  // Stacked slicks, six-spoke service wheel and gas cylinder.
  for(let j=0;j<4;j++){
    const y=200+j*21;
    rect("#050b19",738,y,82,21);rect("#101830",742,y+2,74,16);
    for(let x=744;x<813;x+=6)line("#202c44",x,y+2,x+4,y+16,2);
    rect("#45506b",744,y+2,68);
  }
  for(const [r,c] of [[32,navy],[26,steel],[24,"#d0ecfc"],[22,"#121932"]] as const)oval(c,722,254,r);
  for(let i=0;i<6;i++)line("#9bb6d5",720,252,720+21*Math.sin(i*Math.PI/3),252+21*Math.cos(i*Math.PI/3),5);
  oval(steel,722,254,8);oval(navy,722,254,5);
  rect(navy,831,214,27,73);rect("#ab1f40",834,219,21,63);
  rect("#ff674c",836,222,4,56);rect("#d6c9ab",835,242,19,16);
  rect(steel,840,207,8,8);line(navy,834,205,854,201,4);
  poly("#74bcff12",12,100,152,100,197,238,-15,238);glow(65,211,82,"#ff425041");
}
function serviceBay(p:Pen){
  const {rect,line,gradient,poly,glow}=p;
  gradient(0,288,"#162341","#293c5d","#0c162f");
  for(let x=4;x<880;x+=18){rect("#121a31",x,0,4,273);rect("#5c779459",x+4,0,2,273);}
  rect(navy,0,210,880,78);rect("#ee3c54",0,211,880,6);
  // Raised shutter and an open center door.
  rect(navy,170,58,540,232);
  tools(p);
  for(const x of [176,672]){
    rect(navy,x,35,31,255);rect("#234d79",x+4,41,23,242);
    rect("#498dbb",x+6,45,4,236);
    for(let j=0;j<7;j++)line("#f6bd50",x+4,227+j*7,x+23,215+j*7,4);
    rect(navy,x-4,274,39,17);rect("#526589",x-3,274,37,3);
    rect(cyan,x+21,86,3,102);glow(x+21,142,19,"#5ce6ffa4",90);
  }
  for(let i=0;i<4;i++){
    rect(trim,207,60+12*i,465,9);rect("#536586",207,60+12*i,465,2);
    rect(navy,207,69+12*i,465,3);
  }
  for(let x=211;x<670;x+=24){
    rect("#afc7d9",x,77,12,12);rect("#afc7d9",x+12,89,12,12);
  }
  rect(navy,0,0,880,56);
  for(let x=-66;x<880;x+=76){
    line(trim,x,0,x+39,51,6);line(trim,x+39,51,x+76,0,6);
    line("#466081",x,1,x+39,52);
  }
  rect("#5c465d",0,19,880,5);rect("#ff735c",0,19,880,2);
  rect(navy,0,53,880,11);rect(steel,0,54,880,2);
  for(const x of [83,287,593,797]){
    rect(navy,x-72,54,144,17);rect("#aac4dc",x-68,61,136,5);
    rect("#efffff",x-65,65,130,4);glow(x,66,128,"#89eaff99",42);
    poly("#99edff0e",x-63,68,x+63,68,x+117,285,x-117,285);
  }
}
export function workshop(showroomView=false,compact=false){
  const ctx=surface(880,480), p=brush(ctx), rng=random(27);
  const {gradient,line,rect,glow,oval}=p;
  if(showroomView)showroom(p);
  else {
    ctx.save();ctx.beginPath();ctx.rect(207,105,465,182);ctx.clip();if(compact)ctx.translate(-51,0);harbor(p,false);ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(0,0,880,288);ctx.rect(207,105,465,183);ctx.clip("evenodd");
    serviceBay(p);ctx.restore();
    if(compact){
      // Bring the cabinets and door posts in, keeping the center view and
      // the native pixel aspect of circular objects on narrow screens.
      ctx.drawImage(ctx.canvas,0,71,207,216,120,71,207,216);
      ctx.drawImage(ctx.canvas,672,71,208,216,552,71,208,216);
    }
  }
  gradient(287,193,...(showroomView?["#815773","#3f3759","#201f40","#12162e"]:["#344865","#23324f","#0d172c","#0c1324"]));
  // Glazed concrete versus polished stone. Draw the reflected wall from a
  // stable copy, then score joints into it so joints interrupt reflections.
  const wall=surface(880,287);
  wall.drawImage(ctx.canvas,0,0);
  for(let i=1;i<191;i++){
    ctx.globalAlpha=(showroomView ? .55 : .38)*(1-i/192);
    ctx.drawImage(wall.canvas,0,286-i,880,1,rng(showroomView?1:5)-2,287+i,880,1);
  }
  ctx.globalAlpha=1;
  for(let x=-80;x<965;x+=80){
    const end=440+(x-440)*2.5;
    line("#080e2399",x,287,end,480,2);
    line("#aac7fb42",x+2,287,end+2,480);
  }
  for(const y of [288,300,319,348,393,460]){
    rect("#0c152999",0,y,880,2);rect("#a8e3ff26",0,y+2,880);
  }
  for(let i=0;i<(showroomView?420:1620);i++)rect(i%2?"#87c9fc15":"#11182c26",rng(880),288+rng(192),2+rng(34));
  for(const x of compact?[241,639]:[121,759])glow(x,361,44,showroomView?"#ffd6be42":"#62ceff40",131);
  if(showroomView){
    oval("#090f23aa",440,382,353,46);oval("#9f94b9",440,379,348,42);
    oval("#27263e",440,376,348,42);oval("#4f4660",440,376,333,37);
    glow(440,364,360,"#ffbc9d40",72);
  }else{
    for(const x of compact?[205,627]:[85,747]){
      line("#fbb94896",x,302,x+(x-416)*.43,474,4);
      line("#ffc57899",x+8,302,x+8+(x-416)*.43,474,2);
    }
    glow(440,329,258,"#84d3ff40",81);
  }
  if(compact){
    const crop=surface(640,480);
    crop.drawImage(ctx.canvas,-120,0);
    return crop.canvas;
  }
  return ctx.canvas;
}
