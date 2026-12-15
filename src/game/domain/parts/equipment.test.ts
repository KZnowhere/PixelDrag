import { describe, expect, it } from "vitest";
import { createCatalogAvailability } from "../vehicles/availability";
import { emptyProgression, parseProgression, type OwnedVehicle, type PlayerProgression } from "../progression";
import { acquire, appearance, applyAppearance, equipmentSlot, installed, installedFor, parts, partCategory,
  previewAppearance, previewEquipment, projectInventory, quantity, reserved, restoreFactoryAppearance,
  stock, toggle, validateInstalled, type Part } from "../store";
import { mechanicalKey } from "./mechanical";
import { parseStyle } from "./style";
import { fitted } from "../workshop";
import { calibrate } from "../tuning";
import { makeSave, parseSave } from "../../application/save/schema";
import { createPlayerProfile } from "../player";
import { defaultSettings } from "../../application/settings";
import { defaultBindings } from "../../application/input/bindings";

const id = "kairo-d300-ec-2026";
const availability = createCatalogAvailability([id]);
const item = (id: Part["id"]) => parts.find(p => p.id === id)!;
const tip = item("titanium"), header = item("header"), gold = item("gold"), rose = item("rose");
const selected = (p: PlayerProgression) => p.vehicles.find(v => v.id === p.activeVehicleId)!;
function garage() {
  let p: PlayerProgression = acquire(emptyProgression(), "truck", id, availability);
  for (const part of [tip, header, gold, rose, item("radial"), item("front-sport")]) p = stock(p, part, 1);
  return parseProgression(p);
}
const equip = (p: PlayerProgression, part: Part) => parseProgression(toggle(p, selected(p), part, availability));
const key = (p: PlayerProgression) => {
  const v = selected(p);
  return mechanicalKey(v.configuration, v.installed, v.tune);
};
describe("CP04 independent equipment and inventory", () => {
  it("preserves every catalog row and maps only the cosmetic exhaust tip to a new slot", () => {
    expect(parts).toHaveLength(47);
    expect(new Set(parts.map(equipmentSlot)).size).toBe(30);
    expect(tip.slot).toBe("Exhaust");
    expect(equipmentSlot(tip)).toBe("Exhaust tip");
    expect(equipmentSlot(header)).toBe("Exhaust");
    expect(partCategory(gold)).toBe("performance");
    expect(parts.filter(p => equipmentSlot(p) !== p.slot).map(p => p.id)).toEqual(["titanium"]);
  });
  it.each([[header,tip],[tip,header]])("allows header and tip to coexist in either install order", (a,b) => {
    const initial = garage(), first = equip(initial,a), both = equip(first,b);
    const car = selected(both);
    expect(car.installed).toEqual([a.id,b.id]);
    expect(installed(car,"Exhaust")).toBe(header);
    expect(installed(car,"Exhaust tip")).toBe(tip);
    expect(installedFor(car,tip)).toBe(tip);
    expect(both.parts).toEqual(initial.parts);
    expect(appearance(car).pipe).toBe(1);
    const withoutTip = equip(both,tip);
    expect(selected(withoutTip).installed).toEqual(["header"]);
    expect(key(withoutTip)).toBe(key(both));
    expect(equip(both,header).vehicles[0].installed).toEqual(["titanium"]);
    expect(appearance(equip(both,header).vehicles[0]).pipe).toBe(1);
    expect(calibrate(fitted(id,both))).toEqual(calibrate(fitted(id,withoutTip)));
  });
  it("keeps real slot conflicts and compatibility restrictions", () => {
    const first = equip(garage(), gold);
    const replaced = equip(first, rose);
    expect(selected(replaced).installed).toEqual(["rose"]);
    expect(reserved(replaced,gold)).toBe(0);
    expect(quantity(replaced,gold)).toBe(1);
    expect(() => validateInstalled({...first, vehicles:[{...selected(first),installed:["gold","rose"]}]})).toThrow("Invalid installation");
    expect(() => equip(garage(),item("n2o"))).toThrow("No compatible spare");
    expect(() => validateInstalled({...first, vehicles:[{...selected(first),installed:["unknown"]}]})).toThrow("Invalid installation");
  });
  it("uses canonical owned car even when the caller has an older snapshot; rejects archive and unowned edits", () => {
    const initial = garage(), before = selected(initial);
    const first = equip(initial,header);
    const both = toggle(first,before,tip,availability);
    expect(selected(both).installed).toEqual(["header","titanium"]);
    expect(() => toggle(initial,{...before,id:"missing"},tip,availability)).toThrow("owned");
    expect(() => toggle(initial,before,tip,createCatalogAvailability([]))).toThrow("unavailable");
    expect(() => restoreFactoryAppearance(initial,before,createCatalogAvailability([]))).toThrow("unavailable");
  });
  it("reserves each installed item once across cars and prevents selling or equipping reserved stock", () => {
    const initial = equip(equip(garage(),header),tip);
    const second = parseProgression({...initial,vehicles:[
      {...selected(initial),installed:[]},
      {id:"second",configuration:{vehicleId:"prototype-rwd",engineId:"petrol-i6-turbo",transmissionId:"manual-6-sport"},installed:["titanium"]}
    ]});
    expect(reserved(second,tip)).toBe(1);
    expect(() => equip(second,tip)).toThrow("No compatible spare");
    expect(() => stock(second,tip,-1)).toThrow("No spare parts");
    const supplied = stock(second,tip,1);
    const both = equip(supplied,tip);
    expect(reserved(both,tip)).toBe(2);
    expect(quantity(both,tip)).toBe(2);
    expect(() => stock(both,tip,-1)).toThrow("No spare parts");
    expect(quantity(stock(equip(both,tip),tip,-1),tip)).toBe(1);
  });
  it("projects existing rows without splitting or deleting the persisted inventory", () => {
    const p = {...garage(), parts:[...garage().parts,{id:"history",partId:"old-part",quantity:3}]};
    const view = projectInventory(p);
    expect(view.cosmetic.map(r=>r.partId)).toEqual(["titanium"]);
    expect(view.performance.map(r=>r.partId)).toEqual(p.parts.filter(r=>!["titanium","old-part"].includes(r.partId)).map(r=>r.partId));
    expect(view.unknown).toEqual([{id:"history",partId:"old-part",quantity:3}]);
    expect(view.cosmetic[0]).toBe(p.parts[0]);
    expect(view.cosmetic.length+view.performance.length+view.unknown.length).toBe(p.parts.length);
    expect(parseProgression(p).parts).toEqual(p.parts);
  });
});
describe("CP04 independent appearance choices", () => {
  it("preserves legacy precedence and allows a new rim appearance without changing mechanical wheels", () => {
    const p = equip(equip(equip(garage(),gold),item("radial")),item("front-sport"));
    const original = {...selected(p),style:{wheel:3,pipe:2}};
    const old = parseProgression({...p,vehicles:[original]});
    expect(appearance(selected(old)).wheel).toBe(1);
    const edited = parseProgression(applyAppearance(old,selected(old),{wheel:2,wheelOverride:2},availability));
    expect(appearance(selected(edited)).wheel).toBe(2);
    expect(appearance(selected(edited)).compound).toBe(1);
    expect(appearance(selected(edited)).frontCompound).toBe(3);
    expect(key(edited)).toBe(key(old));
    expect(fitted(id,edited)).toEqual(fitted(id,old));
    expect(edited.parts).toEqual(old.parts);
    expect(selected(edited).installed).toEqual(selected(old).installed);
  });
  it("previews appearance and equipment without mutating ownership, inventory or tune", () => {
    const p = equip(garage(),header), car = selected(p), raw = JSON.stringify(p);
    const predicted = previewEquipment(car,tip);
    expect(predicted.installed).toEqual(["header","titanium"]);
    const look = previewAppearance(car,{paint:4,pipeOverride:2});
    expect(appearance(look).pipe).toBe(2);
    expect(appearance(previewAppearance(predicted,{pipeOverride:2})).pipe).toBe(1);
    expect(JSON.stringify(p)).toBe(raw);
    expect(reserved(p,tip)).toBe(0);
    expect(()=>previewAppearance(car,{wheelOverride:4})).toThrow();
    expect(()=>parseStyle({pipeOverride:2})).toThrow();
  });
  it("restores appearance defaults, retains functional bindings, spares, and all mechanical tuning", () => {
    let p = equip(equip(equip(garage(),gold),header),tip);
    const car: OwnedVehicle = {...selected(p),style:{paint:4,wheelOverride:3,pipeOverride:2},tune:{height:-20}};
    p = parseProgression({...p,vehicles:[car]});
    const next = parseProgression(restoreFactoryAppearance(p,car,availability));
    expect(selected(next).style).toEqual({});
    expect(selected(next).installed).toEqual(["gold","header"]);
    expect(appearance(selected(next)).wheel).toBe(1);
    expect(appearance(selected(next)).pipe).toBe(1);
    expect(selected(next).tune).toEqual(car.tune);
    expect(next.parts).toEqual(p.parts);
    expect(reserved(next,tip)).toBe(0);
    expect(key(next)).toBe(key(p));
  });
  it("round-trips the additive overrides and both exhaust IDs without changing save version or wallet", () => {
    let p = equip(equip(equip(garage(),gold),header),tip);
    p = applyAppearance(p,selected(p),{wheelOverride:2,pipeOverride:2,paint:4},availability);
    const player = {...createPlayerProfile("123e4567-e89b-42d3-a456-426614174000","CP04 Driver"),progression:p};
    const save = makeSave({player,settings:defaultSettings,bindings:defaultBindings},new Date("2026-12-14T00:00:00Z"));
    const reload = parseSave(JSON.parse(JSON.stringify(save)));
    expect(reload).toEqual(save);
    expect(reload.version).toBe(2);
    expect(reload.progress.player?.credits).toBe(player.credits);
    expect(reload.progress.player?.progression?.vehicles[0].style?.wheelOverride).toBe(2);
    expect(reload.progress.player?.progression?.vehicles[0].installed).toEqual(["gold","header","titanium"]);
  });
});
