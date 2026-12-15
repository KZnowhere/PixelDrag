import { expect, type Page } from "@playwright/test";
import type { PlayerProgression } from "../src/game/domain/progression";

export const fixtureId = "123e4567-e89b-42d3-a456-426614174000";
export const bindings = { throttle: "KeyW", brake: "KeyS", clutch: "Space", shiftUp: "KeyE", shiftDown: "KeyQ" };
export const player = (name = "Seed Racer") => ({
  id: fixtureId, name, level: 4, xp: 1200, credits: 12345,
  stats: { racesCompleted: 2, wins: 1, losses: 1, bestQuarterMileMs: 8400, totalDistanceM: 804 },
});
export const v1 = (name = "Seed Racer") => ({ version: 1, savedAt: "2026-01-01T00:00:00.000Z", progress: { player: player(name), bindings } });

export async function openGame(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(".app-header")).toBeVisible();
}
export async function nav(page: Page, route: string) {
  await page.getByRole("button",{name:"Open game menu"}).click();
  await page.locator(".menu-dialog").locator('a[href="' + route + '"]').click();
  await expect(page).toHaveURL(new RegExp(route.replace("?", "\\?") + "$"));
}
export async function waitSaved(page: Page) {
  await expect(page.locator(".save-banner")).toHaveText(/Local save up to date|บันทึกข้อมูลล่าสุดแล้ว/);
}
export async function createProfile(page: Page, name = "Test Racer") {
  await nav(page, "/profile");
  await page.getByLabel("Player name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create player profile" }).click();
  await expect(page.locator(".player-id")).toBeVisible();
  await waitSaved(page);
}
export async function renameProfile(page: Page, name: string) {
  await page.getByLabel("Player name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue(name);
  await waitSaved(page);
}

export async function seedSlot(page: Page, slot: unknown) {
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("pixeldrag-save", 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("slots")) req.result.createObjectStore("slots"); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("slots", "readwrite");
        tx.objectStore("slots").put(value, "primary");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  }, slot);
}
export async function readSlot(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("pixeldrag-save", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction("slots", "readonly");
        const req = tx.objectStore("slots").get("primary");
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  });
}

/** Seed source before the application can write the cutover marker. */
export async function seedBeforeBoot(page:Page,slot:unknown){
  await page.route("**/legacy-fixture",route=>route.fulfill({contentType:"text/html",body:"<html><body>Legacy fixture</body></html>"}));
  await page.goto("/legacy-fixture");await seedSlot(page,slot);
}
export async function readProfiles(page:Page){
  return page.evaluate(()=>JSON.parse(localStorage.getItem("pixeldrag-profiles-v1")!) as {revision:number;legacyMigrated?:true;profiles:{id:string;current:{version:number;progress:{player:{name:string;credits:number;progression:PlayerProgression}}}}[]});
}

/** Explicit browser test setup: own the real released D300 through the ordinary UI.
 * No environment flag or hidden model is needed. Use only in tests that drive a car. */
export async function buyReleasedKairo(page: Page) {
  await openGame(page, "/shop?tab=cars&id=kairo-d300-ec-2026");
  await expect(page.locator(".nameplate h2")).toHaveText("Kairo D300 Extended Cab 3.0T");
  await page.getByRole("button",{name:/^Buy/}).click();
  await page.getByRole("button",{name:/^Confirm/}).click();
  await expect(page.getByText("Owned · Drive")).toBeVisible();
  await waitSaved(page);
}

/** Enter driving tests through the release dealership, before installing a virtual clock. */
export async function setupDriver(page: Page, funded=false) {
  await openGame(page);
  await createProfile(page);
  if(funded) await fundBuild(page);
  await buyReleasedKairo(page);
}
export async function openOwnedGame(page: Page, path: string) {
  await setupDriver(page);
  await openGame(page,path);
}
export async function convertAWD(page: Page) {
  await page.getByRole("button",{name:"Performance",exact:true}).click();
  await page.getByLabel("Assembly").selectOption("Drivetrain");
  await page.getByLabel("Drivetrain",{exact:true}).selectOption("AWD");
  await page.getByRole("button",{name:/^Apply/}).click();
  await expect(page.getByRole("button",{name:/^Apply/})).toBeDisabled();
  await waitSaved(page);
}

/** Fund only a disposable, transaction-free profile for conversion tests. */
export async function fundBuild(page:Page) {
  await page.evaluate(()=>{
    const key="pixeldrag-profiles-v1", data=JSON.parse(localStorage.getItem(key)!);
    const driver=data.profiles[0].current.progress.player;
    if(driver.ledger?.entries?.length)throw Error("Cannot rewrite a wallet with transactions");
    driver.credits=60000;
    localStorage.setItem(key,JSON.stringify(data));
  });
}
