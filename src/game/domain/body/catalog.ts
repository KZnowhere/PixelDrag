import { kairoId } from "../../content/vehicles/diesel-truck/kairo-d300-ec-2026";

export type Label = readonly [english: string, thai: string];
export const sections = {
  front: ["Front Body", "ส่วนหน้า"], hood: ["Hood", "ฝากระโปรงหน้า"],
  cabin: ["Doors & Cabin", "ประตูและแค็บ"], fenders: ["Fenders & Widebody", "ซุ้มล้อและโป่ง"],
  side: ["Side Skirts", "สเกิร์ตและบันได"], rear: ["Rear Body", "ส่วนท้าย"],
  exhaust: ["Exhaust", "ท่อไอเสีย"], lights: ["Lights", "โคมไฟ"],
  aero: ["Aero", "แอโร่"], drag: ["Drag Accessories", "อุปกรณ์แดร็ก"],
  interior: ["Interior", "ภายใน"],
} as const satisfies Record<string, Label>;
export type Section = keyof typeof sections;
export const materials = {
  gloss: ["Gloss carbon","คาร์บอนเงา"], matte: ["Matte carbon","คาร์บอนด้าน"],
  plastic: ["Polymer","พลาสติก"], paint: ["Painted metal","โลหะพ่นสี"],
  metal: ["Brushed aluminium","อะลูมิเนียมปัดลาย"], steel: ["Steel","เหล็ก"],
  chrome: ["Polished stainless","สเตนเลสเงา"], titanium: ["Burnt titanium","ไทเทเนียมเผา"],
  black: ["Matte black","ดำด้าน"], heat: ["Heat-stained steel","เหล็กไล่สี"],
  glass: ["Glass","กระจก"], rubber: ["Rubber","ยาง"], fabric: ["Fabric","ผ้า"],
  frame: ["Exposed structure","โครงเปลือย"], none: ["Bare mount","จุดยึดเปล่า"],
} as const satisfies Record<string, Label>;
type Material = keyof typeof materials;
type Variant = readonly [code: string, en: string, th: string, material: Material, price: number];
type Mount = readonly [x: number, y: number, width: number, height: number];

function slot<const V extends readonly [Variant, ...Variant[]]>(
  section: Section, label: Label, pair: boolean, reference: string, layer: number, mount: Mount, variants: V,
) {
  return Object.freeze({ section, label, pair, reference, layer, mount, variants });
}

// Default first. Zero-cost entries include the historic free trim choices.
// Mount centres and inspection extents use the original 251 × 81 body coordinates.
export const slots = {
  frontBumper: slot("front", ["Front bumper", "กันชนหน้า"], false, "REF04", 40, [240,55,38,24], [
    ["stock", "Factory", "โรงงาน", "plastic", 0],
    ["street", "Street", "สตรีท", "paint", 0],
    ["carbon", "Carbon street", "สตรีทคาร์บอน", "gloss", 920],
    ["drag", "Drag open", "เปิดช่องแดร็ก", "metal", 0],
    ["removed", "Removed", "ถอดออก", "frame", 0],
  ]),
  lip: slot("front", ["Front lip", "ลิ้นหน้า"], false, "REF04", 43, [243,66,44,15], [
    ["none", "None", "ไม่มี", "none", 0],
    ["plus", "OEM+", "เสริมขอบโรงงาน", "paint", 180],
    ["street", "Street lip", "ลิ้นสตรีท", "paint", 0],
    ["carbon", "Carbon splitter", "สปลิตเตอร์คาร์บอน", "gloss", 480],
    ["drag", "Extended drag splitter", "สปลิตเตอร์แดร็กยาว", "metal", 0],
  ]),
  grille: slot("front", ["Front grille", "กระจังหน้า"], false, "REF04", 45, [246,42,24,16], [
    ["stock", "Factory", "โรงงาน", "plastic", 0],
    ["black", "Blackout", "ดำล้วน", "plastic", 140],
    ["mesh", "Mesh", "ตะแกรง", "metal", 250],
    ["carbon", "Carbon surround", "กรอบคาร์บอน", "gloss", 420],
    ["drag", "Minimal drag", "กรอบบางแดร็ก", "metal", 280],
    ["removed", "Removed", "ถอดออก", "frame", 0],
  ]),
  hood: slot("hood", ["Hood", "ฝากระโปรงหน้า"], false, "REF03", 35, [218,26,76,32], [
    ["stock", "Factory painted", "สีโรงงาน", "paint", 0],
    ["carbon", "OEM carbon", "ทรงเดิมคาร์บอน", "gloss", 0],
    ["matte", "Matte carbon", "คาร์บอนด้าน", "matte", 890],
    ["single", "Single vent", "ช่องลมเดี่ยว", "gloss", 960],
    ["twin", "Twin vent", "ช่องลมคู่", "gloss", 1080],
    ["cowl", "Raised cowl", "สันนูนกลาง", "paint", 970],
    ["scoop", "Drag scoop", "สกู๊ปแดร็ก", "gloss", 1250],
    ["removed", "Removed", "ถอดออก", "frame", 0],
  ]),
  frontFender: slot("fenders", ["Front fender", "แก้มหน้า"], true, "REF05", 30, [207,47,58,38], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 860],
    ["vented", "Vented", "ช่องระบายอากาศ", "paint", 660],
    ["smooth", "Smooth widebody", "โป่งเรียบ", "paint", 840],
    ["riveted", "Riveted widebody", "โป่งหมุด", "metal", 0],
    ["cut", "Drag cut", "ตัดซุ้มแดร็ก", "metal", 640],
  ]),
  headlights: slot("lights", ["Headlights", "ไฟหน้า"], true, "REF01", 44, [238,38,30,20], [
    ["stock", "Factory", "โรงงาน", "glass", 0],
    ["smoked", "Smoked", "รมดำ", "glass", 220],
    ["clear", "Clear racing", "ใสเรซซิ่ง", "glass", 320],
    ["black", "Black housing", "โคมดำ", "plastic", 270],
  ]),
  fogs: slot("lights", ["Fog lights", "ไฟตัดหมอก"], true, "REF04", 46, [242,54,23,15], [
    ["stock", "Factory", "โรงงาน", "glass", 0],
    ["smoked", "Smoked", "รมดำ", "glass", 150],
    ["duct", "Intake duct", "ท่อลม", "plastic", 230],
    ["removed", "Removed", "ถอดออก", "none", 0],
  ]),
  frontHook: slot("front", ["Front tow hook", "หูลากหน้า"], false, "REF06", 52, [248,60,24,16], [
    ["none", "None", "ไม่มี", "none", 0],
    ["red", "Red", "แดง", "steel", 120],
    ["black", "Black", "ดำ", "steel", 120],
    ["titanium", "Titanium", "ไทเทเนียม", "titanium", 270],
  ]),
  doors: slot("cabin", ["Main doors", "บานประตู"], true, "REF02", 24, [154,43,68,45], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["smooth", "Smooth painted", "พ่นสีเรียบ", "paint", 540],
    ["carbon", "Gloss carbon", "คาร์บอนเงา", "gloss", 1240],
    ["matte", "Matte carbon", "คาร์บอนด้าน", "matte", 1190],
    ["race", "Lightweight racing", "บานบางเรซซิ่ง", "metal", 910],
  ]),
  cab: slot("cabin", ["Cab panels", "แผงแค็บ"], true, "REF02", 23, [112,42,47,36], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 680],
    ["race", "Lightweight racing", "แผงบางเรซซิ่ง", "metal", 560],
  ]),
  handles: slot("cabin", ["Door handles", "มือเปิดประตู"], true, "REF01", 25, [135,31,25,14], [
    ["stock", "Factory", "โรงงาน", "chrome", 0],
    ["black", "Black", "ดำ", "plastic", 85],
    ["flush", "Flush racing", "ฝังเรียบ", "metal", 180],
  ]),
  mirrors: slot("cabin", ["Side mirrors", "กระจกข้าง"], true, "REF04", 34, [174,21,28,19], [
    ["stock", "Factory", "โรงงาน", "plastic", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 320],
    ["compact", "Compact racing", "เรซซิ่งขนาดเล็ก", "metal", 240],
    ["removed", "Removed", "ถอดออก", "none", 0],
  ]),
  skirts: slot("side", ["Side skirts", "สเกิร์ตข้าง"], true, "REF04", 55, [132,65,117,28], [
    ["none", "None", "ไม่มี", "none", 0],
    ["plus", "OEM+", "เสริมขอบโรงงาน", "plastic", 190],
    ["street", "Street", "สตรีท", "paint", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 610],
    ["drag", "Extended drag", "แดร็กยาว", "metal", 0],
  ]),
  steps: slot("side", ["Side steps", "บันไดข้าง"], true, "REF04", 56, [137,68,113,26], [
    ["none", "None", "ไม่มี", "none", 0],
    ["stock", "Factory", "โรงงาน", "steel", 0],
    ["sport", "Sport", "สปอร์ต", "metal", 380],
  ]),
  glass: slot("cabin", ["Window finish", "ฟิล์มกระจก"], true, "REF01", 29, [142,15,86,35], [
    ["clear", "Clear", "ใส", "glass", 0],
    ["light", "Light tint", "ฟิล์มอ่อน", "glass", 150],
    ["dark", "Dark tint", "ฟิล์มเข้ม", "glass", 210],
    ["race", "Racing polycarbonate", "โพลีคาร์บอเนตแข่ง", "plastic", 430],
  ]),
  interior: slot("interior", ["Interior", "ห้องโดยสาร"], false, "REF07", 11, [137,14,73,32], [
    ["stock", "Factory", "โรงงาน", "fabric", 0],
    ["sport", "Sport", "สปอร์ต", "fabric", 620],
    ["stripped", "Stripped racing", "รื้อภายในแข่ง", "metal", 530],
  ]),
  cage: slot("interior", ["Roll cage", "โรลเคจ"], false, "REF07", 12, [137,14,76,32], [
    ["none", "None", "ไม่มี", "none", 0],
    ["street", "Street cage", "เคจสตรีท", "steel", 0],
    ["full", "Full racing cage", "เคจเต็มคัน", "steel", 795],
  ]),
  net: slot("interior", ["Safety net", "ตาข่ายนิรภัย"], true, "REF07", 28, [152,15,59,31], [
    ["none", "None", "ไม่มี", "none", 0],
    ["black", "Black", "ดำ", "fabric", 185],
    ["red", "Red", "แดง", "fabric", 185],
  ]),
  roof: slot("aero", ["Roof accessory", "อุปกรณ์หลังคา"], false, "REF04", 36, [127,2,81,25], [
    ["none", "None", "ไม่มี", "none", 0],
    ["lip", "Roof lip", "ลิ้นหลังคา", "paint", 195],
    ["spoiler", "Roof spoiler", "สปอยเลอร์หลังคา", "gloss", 380],
    ["scoop", "Racing scoop", "สกู๊ปแข่ง", "plastic", 420],
  ]),
  rearBumper: slot("rear", ["Rear bumper", "กันชนหลัง"], false, "REF06", 39, [16,60,46,26], [
    ["stock", "Factory", "โรงงาน", "plastic", 0],
    ["street", "Street", "สตรีท", "paint", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 740],
    ["drag", "Minimal drag", "แบบบางแดร็ก", "metal", 0],
    ["removed", "Removed", "ถอดออก", "frame", 0],
  ]),
  quarter: slot("fenders", ["Rear quarter", "แก้มกระบะ"], true, "REF05", 21, [52,44,95,49], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 1150],
    ["smooth", "Smooth widebody", "โป่งเรียบ", "paint", 830],
    ["riveted", "Riveted widebody", "โป่งหมุด", "metal", 0],
    ["cut", "Drag cut", "ตัดซุ้มแดร็ก", "metal", 635],
  ]),
  tailgate: slot("rear", ["Tailgate", "ฝาท้าย"], false, "REF02", 22, [10,38,49,39], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["smooth", "Smooth painted", "พ่นสีเรียบ", "paint", 425],
    ["carbon", "Gloss carbon", "คาร์บอนเงา", "gloss", 810],
    ["matte", "Matte carbon", "คาร์บอนด้าน", "matte", 770],
    ["light", "Lightweight", "แผงบาง", "metal", 565],
    ["removed", "Removed", "ถอดออก", "frame", 0],
  ]),
  bed: slot("rear", ["Pickup bed", "พื้นกระบะ"], false, "REF07", 10, [51,22,102,35], [
    ["stock", "Factory", "โรงงาน", "paint", 0],
    ["stripped", "Stripped", "กระบะเปลือย", "steel", 350],
    ["tubbed", "Racing tubbed", "ซุ้มล้อแข่ง", "metal", 620],
  ]),
  cover: slot("rear", ["Bed cover", "ฝาปิดกระบะ"], false, "REF02", 37, [50,22,101,23], [
    ["none", "None", "ไม่มี", "none", 0],
    ["stock", "Factory", "โรงงาน", "plastic", 0],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 795],
    ["flat", "Racing flat cover", "ฝาเรียบเรซซิ่ง", "metal", 510],
  ]),
  tails: slot("lights", ["Tail lights", "ไฟท้าย"], true, "REF01", 44, [8,37,33,31], [
    ["stock", "Factory", "โรงงาน", "glass", 0],
    ["smoked", "Smoked", "รมดำ", "glass", 195],
    ["clear", "Clear", "ใส", "glass", 220],
    ["led", "Racing LED", "แอลอีดีเรซซิ่ง", "glass", 380],
  ]),
  diffuser: slot("aero", ["Rear diffuser", "ดิฟฟิวเซอร์หลัง"], false, "REF04", 51, [15,65,51,22], [
    ["none", "None", "ไม่มี", "none", 0],
    ["street", "Street", "สตรีท", "plastic", 285],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 640],
    ["race", "Racing", "เรซซิ่ง", "metal", 570],
  ]),
  rollBar: slot("rear", ["Bed roll bar", "โรลบาร์กระบะ"], false, "REF07", 15, [78,13,55,30], [
    ["none", "None", "ไม่มี", "none", 0],
    ["street", "Street", "สตรีท", "steel", 385],
    ["race", "Racing", "เรซซิ่ง", "metal", 640],
  ]),
  spoiler: slot("aero", ["Rear spoiler", "สปอยเลอร์ท้าย"], false, "REF04", 50, [12,14,53,33], [
    ["none", "None", "ไม่มี", "none", 0],
    ["lip", "Lip", "ลิ้นท้าย", "paint", 0],
    ["street", "Street wing", "ปีกสตรีท", "paint", 445],
    ["gt", "GT wing", "ปีกจีที", "gloss", 0],
    ["drag", "Drag wing", "ปีกแดร็ก", "metal", 560],
  ]),
  brace: slot("drag", ["Rear bracing", "ค้ำกระบะ"], false, "REF07", 16, [53,18,86,26], [
    ["none", "None", "ไม่มี", "none", 0],
    ["cross", "Cross brace", "ค้ำขวาง", "steel", 270],
    ["x", "X-brace", "ค้ำกากบาท", "steel", 380],
  ]),
  bar: slot("drag", ["Wheelie bar", "บาร์กันยก"], false, "REF07", 53, [-2,69,61,25], [
    ["none", "None", "ไม่มี", "none", 0],
    ["short", "Short", "สั้น", "steel", 440],
    ["extended", "Extended", "ยาว", "steel", 0],
  ]),
  chute: slot("drag", ["Parachute", "ร่มเบรก"], false, "REF07", 54, [-7,48,40,26], [
    ["none", "None", "ไม่มี", "none", 0],
    ["single", "Single", "เดี่ยว", "fabric", 0],
    ["dual", "Dual", "คู่", "fabric", 680],
  ]),
  layout: slot("exhaust", ["Exhaust layout", "ทางออกท่อ"], false, "REF07", 60, [17,66,48,22], [
    ["stock", "Factory rear exit", "ท้ายโรงงาน", "steel", 0],
    ["straight", "Straight rear", "ปลายตรงท้าย", "steel", 240],
    ["side", "Side exit", "ออกข้าง", "steel", 0],
    ["fender", "Fender exit", "ออกแก้มหน้า", "steel", 390],
    ["hood", "Hood exit", "ออกฝากระโปรง", "steel", 480],
    ["dual", "Dual rear", "ท้ายคู่", "steel", 520],
  ]),
  metal: slot("exhaust", ["Exhaust finish", "ผิวท่อไอเสีย"], false, "REF07", 61, [17,66,34,18], [
    ["steel", "Factory steel", "เหล็กโรงงาน", "steel", 0],
    ["polished", "Polished stainless", "สเตนเลสเงา", "chrome", 165],
    ["titanium", "Burnt titanium", "ไทเทเนียมเผา", "titanium", 0],
    ["black", "Matte black", "ดำด้าน", "black", 155],
    ["heat", "Heat stained", "สีไล่ความร้อน", "heat", 240],
  ]),
  tip: slot("exhaust", ["Tip shape", "ทรงปลายท่อ"], false, "REF07", 62, [17,66,34,18], [
    ["round", "Round", "กลม", "steel", 0],
    ["large", "Large round", "กลมใหญ่", "steel", 100],
    ["oval", "Oval", "วงรี", "steel", 120],
    ["slash", "Slash cut", "ตัดเฉียง", "steel", 120],
    ["angle", "Angled racing", "เอียงเรซซิ่ง", "steel", 170],
  ]),
  pins: slot("hood", ["Hood pins", "กิ๊บล็อกฝากระโปรง"], true, "REF03", 48, [218,29,57,19], [
    ["none", "None", "ไม่มี", "none", 0],
    ["lock", "Quick release", "ปลดเร็ว", "chrome", 170],
  ]),
  canards: slot("aero", ["Front canards", "คานาร์ดหน้า"], true, "REF04", 49, [241,58,33,19], [
    ["none", "None", "ไม่มี", "none", 0],
    ["carbon", "Carbon blades", "ครีบคาร์บอน", "gloss", 320],
  ]),
  rearHook: slot("rear", ["Rear tow hook", "หูลากหลัง"], false, "REF06", 52, [9,63,27,19], [
    ["none", "None", "ไม่มี", "none", 0],
    ["red", "Red", "แดง", "steel", 120],
    ["black", "Black", "ดำ", "steel", 120],
  ]),
  vents: slot("fenders", ["Fender vents", "ช่องลมแก้ม"], true, "REF02", 38, [191,38,26,18], [
    ["none", "None", "ไม่มี", "none", 0],
    ["slats", "Slatted vents", "ครีบระบาย", "plastic", 180],
  ]),
  cooler: slot("front", ["Intercooler face", "หน้าอินเตอร์คูลเลอร์"], false, "REF06", 7, [241,54,34,23], [
    ["stock", "Factory", "โรงงาน", "steel", 0],
    ["bright", "Polished fins", "ครีบเงา", "metal", 380],
    ["dark", "Black fins", "ครีบดำ", "black", 315],
  ]),
  support: slot("front", ["Radiator support", "แผงยึดหม้อน้ำ"], false, "REF06", 8, [241,47,28,22], [
    ["stock", "Factory", "โรงงาน", "steel", 0],
    ["red", "Red tube", "ท่อแดง", "steel", 245],
    ["alloy", "Drilled alloy", "อะลูมิเนียมเจาะรู", "metal", 285],
  ]),
  cell: slot("drag", ["Bed fuel cell", "ถังเชื้อเพลิงกระบะ"], false, "REF07", 14, [43,18,43,24], [
    ["none", "None", "ไม่มี", "none", 0],
    ["race", "Racing cell", "ถังแข่ง", "metal", 430],
  ]),
  antenna: slot("cabin", ["Antenna", "เสาอากาศ"], false, "REF01", 37, [104,0,37,24], [
    ["none", "None", "ไม่มี", "none", 0],
    ["race", "Racing whip", "เสาแข่ง", "black", 80],
  ]),
  mudguards: slot("side", ["Mudguards", "ยางกันโคลน"], true, "REF01", 56, [110,65,188,33], [
    ["stock", "Factory", "โรงงาน", "rubber", 0],
    ["removed", "Removed", "ถอดออก", "none", 0],
  ]),
  trim: slot("cabin", ["Window trim", "ขอบกระจก"], true, "REF01", 31, [143,15,94,37], [
    ["stock", "Factory", "โรงงาน", "rubber", 0],
    ["chrome", "Chrome", "โครเมียม", "chrome", 185],
    ["carbon", "Carbon", "คาร์บอน", "gloss", 280],
  ]),
  accents: slot("cabin", ["Panel accents", "คิ้วตัวถัง"], true, "REF02", 32, [130,49,105,34], [
    ["none", "None", "ไม่มี", "none", 0],
    ["carbon", "Carbon strip", "แถบคาร์บอน", "gloss", 260],
  ]),
  calipers: slot("fenders", ["Brake calipers", "คาลิเปอร์เบรก"], true, "REF05", 70, [208,65,45,38], [
    ["stock", "Factory", "โรงงาน", "steel", 0],
    ["red", "Red", "แดง", "paint", 140],
    ["yellow", "Yellow", "เหลือง", "paint", 140],
    ["blue", "Blue", "น้ำเงิน", "paint", 140],
  ]),
} as const;
export type BodySlot = keyof typeof slots;
export type BodyCode<K extends BodySlot> = typeof slots[K]["variants"][number][0];
export type BodySetup = { readonly [K in BodySlot]?: BodyCode<K> };
export type FittedBody = Required<BodySetup>;
export const bodySlots = Object.freeze(Object.keys(slots) as BodySlot[]);
export const factoryBody = Object.freeze(Object.fromEntries(
  bodySlots.map(key => [key, slots[key].variants[0][0]]),
) as FittedBody);
export const bodyClassification = {kind: "COSMETIC", visual: "body-panel"} as const;
export const bodySlot = "Body" as const;
export type BodyId = `kd300-${string}-${string}`;

function variant(key: BodySlot, [code, en, th, material, price]: Variant) {
  const slug = key.replace(/[A-Z]/g, c => "-" + c.toLowerCase());
  const id: BodyId = `kd300-${slug}-${code}`;
  return Object.freeze({
    ...bodyClassification, id, slot: key, code, label: [en, th] as Label, material, price,
    vehicleId: kairoId, render: slots[key],
    acquisition: price ? "purchase" : "free",
    state: code === factoryBody[key] ? "default" : code === "removed" ? "removed" : "fitted",
  } as const);
}
export type BodyVariant = ReturnType<typeof variant>;
export const bodyCatalog = Object.freeze(bodySlots.flatMap(key =>
  slots[key].variants.map(row => variant(key, row))));
const byId = new Map<string, BodyVariant>(bodyCatalog.map(v => [v.id, v]));
const byCode = new Map(bodyCatalog.map(v => [v.slot + "/" + v.code, v]));
export const bodyItem = (id: string) => byId.get(id);
export function option(key: BodySlot, code: string) {
  const value = byCode.get(key + "/" + code);
  if (!value) throw Error("Unknown body selection");
  return value;
}
// Only purchasable designs enter the existing five-field inventory registry.
export const bodyParts = Object.freeze(bodyCatalog.filter(v => v.price > 0).map(v =>
  Object.freeze({ id: v.id, slot: bodySlot, name: v.render.label[0] + " · " + v.label[0],
    price: v.price, stat: materials[v.material][0] })));
