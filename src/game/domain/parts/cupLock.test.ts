import { describe, it, expect } from "vitest";
import { encodeCupLock, migrateCupLock } from "./cupLock";
import { buildLock, cupById, qualifies, advanceCup, assertCupEdit } from "../cup";
import { emptyProgression, parseProgression, type PlayerProgression } from "../progression";
import { acquire, parts, stock, toggle, applyAppearance, restoreFactoryAppearance } from "../store";
import { createCatalogAvailability } from "../vehicles/availability";
import { vehicleRegistry } from "../vehicles/catalog";

const model="kairo-d300-ec-2026", available=createCatalogAvailability([model]);
const tip=parts.find(p=>p.id==="titanium")!, header=parts.find(p=>p.id==="header")!;
const config=vehicleRegistry.stockConfiguration(model);
function garage(): PlayerProgression {
  const p=acquire(emptyProgression(),"car",model,available);
  return stock(stock(p,tip,1),header,1);
}
const field=Array.from({length:7},(_,i)=>({vehicle:model,seed:i+1,difficulty:1}));
function legacy(p:ReturnType<typeof garage>, cup="stock") {
  return {...p, bracket:{version:1,id:"paid-cup",owner:"car",cup,round:1,
    lock:encodeCupLock(p.vehicles[0]),field,opponents:[field[0],field[2],field[3]]}};
}
describe("CP07 lock compatibility",()=>{
  it("accepts stock cosmetics but rejects mechanical parts and tune",()=>{
    const p=garage(), c=cupById("stock");
    const trim=toggle(p,p.vehicles[0],tip,available);
    expect(qualifies(c,model,trim)).toBe(true);
    expect(qualifies(c,model,toggle(trim,trim.vehicles[0],header,available))).toBe(false);
    expect(qualifies(c,model,{...trim,vehicles:[{...trim.vehicles[0],tune:{rear:190}}]})).toBe(false);
  });
  it("migrates the exact complete V1 lock once, preserving bracket identity and all saved rows",()=>{
    const p=garage(), trimmed=toggle(p,p.vehicles[0],tip,available), raw=legacy(trimmed,"open");
    const snapshot=JSON.stringify(raw), next=parseProgression(raw);
    expect(next.bracket).toMatchObject({...raw.bracket,version:2,lock:buildLock(trimmed.vehicles[0])});
    expect(next.vehicles).toEqual(trimmed.vehicles);expect(next.parts).toEqual(trimmed.parts);
    expect(parseProgression(JSON.parse(JSON.stringify(next)))).toEqual(next);
    expect(JSON.stringify(raw)).toBe(snapshot);
    expect(()=>parseProgression({...raw,bracket:{...raw.bracket,lock:buildLock(trimmed.vehicles[0])}})).toThrow("Cup build");
    expect(()=>parseProgression({...raw,vehicles:[{...trimmed.vehicles[0],installed:[]}]})).toThrow("Cup build");
  });
  it("permits cosmetic equipment, style and reset during a paid cup without changing the lock",()=>{
    const p=parseProgression(legacy(garage())), trim=parseProgression(toggle(p,p.vehicles[0],tip,available));
    const styled=parseProgression(applyAppearance(trim,trim.vehicles[0],{paint:2,wheelOverride:3},available));
    const restored=parseProgression(restoreFactoryAppearance(styled,styled.vehicles[0],available));
    for(const next of [trim,styled,restored]) {
      expect(next.bracket).toEqual(p.bracket);expect(()=>assertCupEdit(p,next)).not.toThrow();
    }
    expect(()=>toggle(p,p.vehicles[0],header,available)).toThrow("Cup build");
    expect(()=>parseProgression({...p,vehicles:[{...p.vehicles[0],tune:{rear:190}}]})).toThrow("Cup build");
  });
  it("rejects replacing an already paid event, jumping rounds, erasing history or restoring a forfeited cup",()=>{
    const p=parseProgression(legacy(garage()));
    expect(()=>assertCupEdit(p,advanceCup(p,true))).toThrow("bracket");
    expect(()=>assertCupEdit(p,{...p,bracket:{...p.bracket!,id:"other"}})).toThrow("bracket");
    expect(()=>assertCupEdit(p,{...p,bracket:undefined})).toThrow("forfeited");
    const closed=advanceCup(p,false);
    expect(()=>assertCupEdit(p,closed)).not.toThrow();
    expect(()=>assertCupEdit(closed,p,"recovery")).toThrow();
    expect(()=>assertCupEdit(closed,{...closed,cupHistory:[]})).toThrow("history");
  });
  it("requires an exact legacy lock before excluding cosmetics and rejects unknown versions",()=>{
    const car={configuration:config,installed:["titanium","gold"],tune:{rear:190}};
    const old=encodeCupLock(car), modern=encodeCupLock(car,["gold"]);
    expect(migrateCupLock(1,old,car,["gold"])).toBe(modern);
    expect(migrateCupLock(2,modern,car,["gold"])).toBe(modern);
    expect(()=>migrateCupLock(1,modern,car,["gold"])).toThrow();
    expect(()=>migrateCupLock(3,modern,car,["gold"])).toThrow();
  });
});
