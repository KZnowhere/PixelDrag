import type { TrackId } from "../../domain/racing/tracks";
import { brush, random } from "./pixels";

const steel="#17223f", ice="#92bcea";
// All coordinates are in the 640 x 240 reference tile. Geometry runs once
// per track and quality tier, never in a physics tick.
export function landmarks(id:TrackId,bg:ReturnType<typeof brush>,p:ReturnType<typeof brush>,accent:string){
  const rng=random(981), {rect,line,oval,poly,glow}=p;
  if(id==="professional" || id==="international"){
    for(let x=0;x<640;x+=160){
      // Stadium trusses and cantilevered hospitality boxes.
      for(let i=0;i<12;i++){
        const a=x+i*13;
        line(steel,a,31,a+6,23,1.5);line(steel,a+6,23,a+13,31,1.5);
        line(ice,a+6,23,a+13,31,.5);
      }
      rect(steel,x,22,160,2);rect(ice,x,22,160,.5);
      rect(steel,x+1,41,159,3);
      for(let j=0;j<7;j++){
        rect("#11153951",x+9,51+j*6,143,1.5);
        rect("#b9d5dc88",x+9,51+j*6,143,.5);
      }
      for(const k of [15,69,120]) {
        rect(steel,x+k,45,4,49);
        for(let j=0;j<12;j++)rect("#95a2c3",x+k,46+j*4,4);
      }
      if(id==="international"){
        rect("#0d1532",x+42,9,74,23);rect(ice,x+43,10,72,2);
        for(let j=45;j<114;j+=10){
          rect("#3085ac",x+j,14,8,12);
          poly("#86e2fb",x+j,14,x+j+8,14,x+j,24);
        }
        rect(accent,x+44,28,70);
        for(let j=50;j<111;j+=12)rect("#ffd992",x+j,30,7);
      }else for(let j=0;j<9;j++)rect("#cce8ff",x+12+j*15,38,9);
    }
  }else if(id==="desert"){
    for(let x=0;x<640;x+=40){
      const y=71+rng(11);
      bg.poly("#ad403f",x-21,98,x,y,x+23,y-8,x+42,99);
      bg.line("#f77f53",x,y,x+23,y-8,2);
      for(let j=0;j<8;j++)bg.rect("#832e476b",x+rng(36),y+rng(12),rng(19),.5);
    }
    for(let x=91;x<640;x+=214){
      rect("#622b45",x,32,2,62);oval("#ffe4a6",x,32,2);
      for(let j=0;j<3;j++){
        const a=j*2*Math.PI/3+.25;
        const dx=Math.sin(a),dy=Math.cos(a);
        poly("#ffe5b3",x,32,x+dx*23,32+dy*23,x+dx*6+dy*3,32+dy*6-dx*3);
      }
    }
    for(let j=0;j<116;j++)oval("#592a40",rng(640),95,2+rng(6),rng(5)+.5);
  }else if(id==="airport"){
    for(let i=0;i<4;i++){
      bg.line(steel,87+i*8,21,90+i*8,33,1.5);
      bg.rect("#8e7191",98,44+i*14,9,3);
    }
    for(let j=0;j<13;j++)bg.rect(steel,301+j*3.6,52,2,1.5);
    bg.poly("#b38dad",320,54,330,54,305,64,296,64);
    bg.rect("#f5e3ee",311,60,11,3);
    for(let x=55;x<634;x+=160){
      rect(steel,x,47,1.5,47);rect("#fa4c3c",x-1,45,4,3);
      for(let i=0;i<6;i++)rect(i%2?"#fff4ce":"#e34367",x+i*3,47+i*.6,3,6-i*.6);
      line("#91a1cc",x-31,77,x-31,91);
    }
  }else if(id==="industrial"){
    for(const x of [90,287,492]){
      // Dock gantries with suspended hooks.
      rect(steel,x,23,5,58);rect("#bf6659",x+1,24,1,56);
      line(steel,x-21,34,x+67,34,4);line(accent,x-21,34,x+67,34,.5);
      line(steel,x-14,34,x+2,14,1.5);
      line(steel,x+2,14,x+59,34,1.5);line(steel,x+2,14,x+2,24,1.5);
      rect(steel,x+43,37,1,17);rect(steel,x+49,37,1,17);
      rect(steel,x+42,53,10,4);rect(accent,x+43,54,7,1);
      rect("#ff6768",x+1,12,2,2);glow(x+2,13,8,"#ff7227cc");
      rect(steel,x-17,25,13,8);
    }
  }else{
    for(let x=0;x<640;x+=80){
      rect("#070e31",x+9,52,55,13);rect(accent,x+10,53,53,.5);
      for(let i=0;i<4;i++){
        const a=x+16+i*11;
        line("#39f3ef",a,55,a+6,58,1.5);line("#39f3ef",a+6,58,a,61,1.5);
      }
      glow(x+36,60,39,"#e024b854",12);
      rect("#4efbf8",x+69,42,2,31);glow(x+70,53,10,"#00fefe4e",33);
    }
  }
  for(let x=0;x<640;x+=80){
    // Mesh catch fence and overhead wash.
    rect(steel,x,77,1.5,18);rect("#8c9dbe",x+.5,78,.5,15);
    for(let i=0;i<16;i++){
      const a=x+i*5;
      line("#121e3e74",a,80,a+14,94,.5);line("#e9fbff51",a,80,a-14,94,.5);
    }
    rect("#c0def3b0",x,79,80,1);
    if(x%160===0){
      poly("#a3e7ff16",x+20,24,x+43,24,x+74,94,x-10,94);
      rect("#d1ecff",x+19,16,25,.5);
      glow(x+32,24,22,"#c5faff4d",49);
    }
  }
}
export function trackSurface(p:ReturnType<typeof brush>,accent:string,night:boolean){
  const {rect,line,glow}=p, rng=random(473);
  for(let x=0;x<640;x+=80){
    rect("#c3d1e5",x,93,80,1.5);rect("#1c2442",x,95,80);
    rect("#ffffff66",x,96,78,.5);rect("#0a122de1",x,108,80,3);
    for(let i=0;i<80;i+=10){
      rect("#323b52",x+i,111,8,.5);rect("#a7beca",x+i+3,109,1,1);
      line("#030a2238",x+i,230,x+i+4,236,1);
    }
    for(let i=0;i<4;i++)rect("#d9edf0c4",x+4+i*11,106,2,.5);
    if(night){
      glow(x+30,118,33,x%160?accent+"50":"#88f6ff55",49);
      for(let j=0;j<95;j++)rect(j%3?accent+"29":"#7adaff33",x+13+rng(30),115+rng(112),rng(10),.5);
    }
  }
  for(const y of [148,160,200,214]){
    rect("#080d231d",0,y-2,640,8);
    for(let i=0;i<145;i++)rect(i%5?"#080d2340":"#a2b6ce17",rng(640),y+rng(6),rng(28),.5);
  }
  for(let j=0;j<1250;j++)rect("#becfe323",rng(640),115+rng(114),rng(4),.5);
  rect("#060b2280",0,114,640,2);
  rect("#a7c4db8e",0,230,640,1);
}
