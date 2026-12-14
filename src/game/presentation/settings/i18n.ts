import type { GameSettings } from "../../application/settings";

const thai: Readonly<Record<string, string>> = Object.freeze({
 General:"ทั่วไป",Keyboard:"แป้นพิมพ์",Drive:"การขับขี่",Touch:"สัมผัส",Gamepad:"เกมแพด",Access:"การเข้าถึง",Saves:"ไฟล์เซฟ",
  "Guest driver":"นักขับรับเชิญ", "Create profile":"สร้างโปรไฟล์", Race:"แข่ง", Career:"อาชีพ", Tuning:"ปรับแต่ง", Dealership:"โชว์รูม", Store:"ร้านค้า", "New Game":"เกมใหม่", Continue:"เล่นต่อ",
  "Main Menu": "เมนูหลัก", Play: "เล่น", Garage: "โรงรถ", Shop: "ร้านค้า", Profile: "โปรไฟล์", Settings: "ตั้งค่า",
  "Return to the main menu.": "กลับเมนูหลัก", "Open the functional track preview.": "เปิดสนามทดสอบ",
  "View the prototype vehicle.": "ดูรถต้นแบบ", "Open the future parts and vehicle shop.": "เปิดหน้าร้านรถและอะไหล่",
  "Create or view your local player profile.": "สร้างหรือดูโปรไฟล์ผู้เล่น", "Open the future settings screen.": "เปิดหน้าตั้งค่า",
  "Back to Main Menu": "กลับเมนูหลัก", "Game navigation": "เมนูเกม", "Skip to content": "ข้ามไปยังเนื้อหา",
  "Functional prototype / Phase 01": "เกมต้นแบบ / ระยะที่ 01", "2D side-view drag racing. Choose a destination.": "เกมแดร็กเรซซิ่งมุมข้าง 2D เลือกหน้าที่ต้องการ",
  "Garage and Shop are development previews. Settings supports session keyboard bindings; other gameplay features arrive in later milestones.": "โรงรถและร้านค้ายังเป็นหน้าทดสอบ ระบบเกมอื่นจะเพิ่มในระยะถัดไป",
  "Configure game preferences and manage local saves.": "ตั้งค่าเกมและจัดการเซฟในเครื่อง",
  "Prototype track and simulation diagnostics.": "สนามต้นแบบและข้อมูลทดสอบการจำลอง",
  "Read-only prototype vehicle data.": "ข้อมูลรถต้นแบบสำหรับดูเท่านั้น", "Future vehicle and parts shop.": "ร้านรถและอะไหล่ในอนาคต",
  "Create and manage your local racing identity.": "สร้างและจัดการโปรไฟล์นักแข่งในเครื่อง",
  "Screen not found": "ไม่พบหน้า", "This destination does not exist. Return to the main menu.": "ไม่พบหน้านี้ กรุณากลับเมนูหลัก",
  Language: "ภาษา", Audio: "เสียง", Display: "การแสดงผล", Controls: "การควบคุม", "Game preferences": "การตั้งค่าเกม",
  "Master volume": "ระดับเสียงหลัก", "Music volume": "ระดับเสียงเพลง", "Effects volume": "ระดับเสียงเอฟเฟกต์",
  Mute: "ปิดเสียง", "Test music volume": "ทดสอบเสียงเพลง", "Test effects volume": "ทดสอบเสียงเอฟเฟกต์",
  "Audio preview only; game sound assets arrive in a later phase.": "ทดสอบระดับเสียงเท่านั้น เสียงเกมจริงจะเพิ่มในระยะถัดไป",
  "Graphics detail": "รายละเอียดภาพ", Standard: "มาตรฐาน", Simple: "แบบเรียบง่าย",
  "FPS limit": "จำกัด FPS", Unlimited: "ไม่จำกัด", "Viewport size": "ขนาดพื้นที่แสดงผล", Fit: "เต็มพื้นที่", Compact: "ขนาดกะทัดรัด",
  "Touch controls": "ปุ่มสัมผัส", Auto: "อัตโนมัติ", Show: "แสดง", Hide: "ซ่อน", "Pause when focus is lost": "หยุดเกมเมื่อหน้าต่างเสียโฟกัส",
  "Restore default preferences": "คืนค่าการตั้งค่าเริ่มต้น", "Preferences reset. Player progress and keybindings are unchanged.": "คืนค่าแล้ว ข้อมูลผู้เล่นและปุ่มคีย์บอร์ดไม่เปลี่ยน",
  "Preferences autosave locally. Display limits do not change the 60 Hz simulation.": "บันทึกการตั้งค่าในเครื่องอัตโนมัติ การจำกัดภาพไม่เปลี่ยนการจำลอง 60 Hz",
  "Thai translation covers navigation and settings; unfinished screens and diagnostic text may still use English.": "แปลเมนูและการตั้งค่าแล้ว หน้าที่ยังพัฒนาไม่เสร็จและข้อความวินิจฉัยอาจยังเป็นภาษาอังกฤษ",
  "Audio preview unavailable": "ไม่สามารถทดสอบเสียงได้", "Keyboard bindings": "ปุ่มคีย์บอร์ด",
  "Choose a distinct physical key for each control. Changes apply immediately and autosave locally when storage is available.": "เลือกปุ่มที่ไม่ซ้ำกัน การเปลี่ยนมีผลทันทีและบันทึกในเครื่องเมื่อใช้งานพื้นที่จัดเก็บได้",
  "Restore default bindings": "คืนค่าปุ่มเริ่มต้น", Throttle: "คันเร่ง", Brake: "เบรก", Clutch: "คลัตช์", "Shift up": "เพิ่มเกียร์", "Shift down": "ลดเกียร์",
  "Save data": "ข้อมูลเซฟ", "Save now": "บันทึกทันที", "Export JSON backup": "ส่งออกไฟล์สำรอง JSON", "Import JSON backup": "นำเข้าไฟล์สำรอง JSON",
  "Restore previous save": "กู้คืนเซฟก่อนหน้า", Status: "สถานะ", "Last saved": "บันทึกล่าสุด", "Previous save": "เซฟก่อนหน้า",
  Available: "มี", None: "ไม่มี", Never: "ยังไม่เคย", "Local save up to date": "บันทึกข้อมูลล่าสุดแล้ว", "No local save yet": "ยังไม่มีเซฟในเครื่อง",
  "Saving…": "กำลังบันทึก…", "Restoring save…": "กำลังกู้คืน…", "Unsaved changes": "ยังไม่ได้บันทึก", "Driving controls": "ปุ่มควบคุมรถ",
  Pressed: "กดอยู่", Released: "ปล่อยแล้ว", "Release all controls": "ปล่อยทุกปุ่ม",
});
export function translate(language: GameSettings["language"], text: string): string {
  return language === "th" && Object.prototype.hasOwnProperty.call(thai, text) ? thai[text] : text;
}
