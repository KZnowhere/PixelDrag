import { test, expect } from "@playwright/test";
import { createProfile, nav, openOwnedGame, openGame,buyReleasedKairo, renameProfile, waitSaved, seedBeforeBoot, readSlot, readProfiles, v1, fixtureId } from "./helpers";

test("navigation, invalid routes, canvas lifecycle and no runtime reset", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await openGame(page);
  for (const route of ["/garage", "/shop", "/settings", "/profile"]) {
    await nav(page, route);
    await expect(page.locator(".game-nav a[aria-current=page]")).toHaveAttribute("href", route);
    await expect(page.locator("canvas")).toHaveCount(0);
  }
  await createProfile(page);await buyReleasedKairo(page);
  await nav(page, "/play?view=bench");
  const canvas = page.locator(".game-host canvas");
  await expect(canvas).toHaveCount(1);
  await page.getByRole("button", { name: "Start clock" }).click();
  const diagnostics = page.getByRole("region", { name: "Game runtime diagnostics" });
  await expect(diagnostics).toContainText("Status: running");
  await expect.poll(async () => Number((await diagnostics.innerText()).match(/Tick: (\d+)/)?.[1] ?? 0)).toBeGreaterThan(1);
  await nav(page, "/garage");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/play\?view=bench$/);
  await expect(diagnostics).toContainText("Status: paused");
  await expect.poll(async () => Number((await diagnostics.innerText()).match(/Tick: (\d+)/)?.[1] ?? 0)).toBeGreaterThan(1);
  const frozen = await diagnostics.innerText();
  await page.waitForTimeout(200);
  expect(await diagnostics.innerText()).toBe(frozen);
  for (let i = 0; i < 3; i++) {
    await nav(page, "/garage"); await expect(page.locator("canvas")).toHaveCount(0);
    await nav(page, "/play?view=bench"); await expect(canvas).toHaveCount(1);
  }
  await page.getByRole("button", { name: "Reset clock" }).click();
  await expect(diagnostics).toContainText("Tick: 0");
  await page.goto("/unknown-screen");
  await expect(page.getByRole("heading", { name: "Screen not found" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("keyboard hold, release, repeat, blur and remap", async ({ page }) => {
  await openOwnedGame(page, "/play?view=bench");
  const panel = page.getByRole("region", { name: "Driving controls" });
  const throttle = panel.getByRole("button", { name: /Throttle/ });
  const brake = panel.getByRole("button", { name: /Brake/ });
  await panel.focus();
  await page.keyboard.down("w"); await page.keyboard.down("w");
  await expect(throttle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("s");
  await expect(brake).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.up("w"); await expect(throttle).toHaveAttribute("aria-pressed", "false");
  await expect(brake).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(brake).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.up("s");
  await nav(page, "/settings");
  await page.getByLabel("Settings category").selectOption("Keyboard");
  await page.getByLabel("Throttle", { exact: true }).selectOption("ArrowUp");
  await waitSaved(page);
  await nav(page, "/play?view=bench");
  await panel.focus();
  await page.keyboard.down("w"); await expect(throttle).toHaveAttribute("aria-pressed", "false"); await page.keyboard.up("w");
  await page.keyboard.down("ArrowUp"); await expect(throttle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.up("ArrowUp"); await expect(throttle).toHaveAttribute("aria-pressed", "false");
});

test("profile, settings and remapped controls survive reload", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "นักแข่ง 73");
  const id = await page.locator(".player-id code").innerText();
  await renameProfile(page, "Racer 73");await waitSaved(page);await buyReleasedKairo(page);
  await nav(page, "/settings");
  await page.getByLabel("Settings category").selectOption("Keyboard");
  await page.getByLabel("Throttle", { exact: true }).selectOption("ArrowUp");
  await page.getByLabel("Settings category").selectOption("Display");
  await page.getByLabel("FPS limit").selectOption("30");
  await page.getByLabel("Viewport size").selectOption("compact");
  await page.getByLabel("Settings category").selectOption("Audio");
  await page.getByLabel("Mute", { exact: true }).check();
  await page.getByLabel("Settings category").selectOption("General");
  await page.getByLabel("Language", { exact: true }).selectOption("th");
  await waitSaved(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page.getByLabel("ภาษา", { exact: true })).toHaveValue("th");
  await page.getByLabel("Settings category").selectOption("Display");
  await expect(page.getByLabel("จำกัด FPS")).toHaveValue("30");
  await page.getByLabel("Settings category").selectOption("Keyboard");
  await expect(page.getByLabel("คันเร่ง", { exact: true })).toHaveValue("ArrowUp");
  await page.getByLabel("Settings category").selectOption("Audio");
  await expect(page.getByLabel("ปิดเสียง", { exact: true })).toBeChecked();
  await nav(page, "/play?view=bench");
  await expect(page.locator(".game-host canvas")).toHaveCount(1);
  expect(await page.locator(".game-host").evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(641);
  await nav(page, "/settings");
  await page.getByRole("button", { name: "คืนค่าการตั้งค่าเริ่มต้น" }).click();
  await waitSaved(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByLabel("Settings category").selectOption("Keyboard");
  await expect(page.getByLabel("Throttle", { exact: true })).toHaveValue("ArrowUp");
  await nav(page, "/profile");
  await expect(page.locator(".player-id code")).toHaveText(id);
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Racer 73");
});

test("real IndexedDB v1 migration preserves progression and original source", async ({ page }) => {
  await seedBeforeBoot(page, { revision: 1, current: v1(), backup: null });
  await openGame(page);
  await expect(page.locator(".app-header")).toBeVisible();
  await expect.poll(async () => (await readProfiles(page)).profiles[0].current.version).toBe(2);
  expect(await readSlot(page)).toEqual({revision:1,current:v1(),backup:null});
  await waitSaved(page);
  await nav(page, "/profile");
  await expect(page.locator(".player-id code")).toHaveText(fixtureId);
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Seed Racer");
  await page.getByRole("button",{name:"Career",exact:true}).click();
  await expect(page.getByRole("region", { name: "Progression" })).toContainText("12,345");
  await expect(page.getByRole("region", { name: "Race statistics" })).toContainText("8.400 s");
});

test("backup export, invalid import and confirmed restore", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Original");
  await renameProfile(page, "Latest");
  await nav(page, "/settings");
  await page.getByLabel("Settings category").selectOption("Saves");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON backup" }).click();
  const exported = await download;
  expect(exported.suggestedFilename()).toMatch(/^pixeldrag-save-.*\.json$/);
  const stream = await exported.createReadStream();
  const chunks: Buffer[] = [];
  if (!stream) throw new Error("Download stream unavailable");
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const json = Buffer.concat(chunks);
  expect(JSON.parse(json.toString()).progress.player.name).toBe("Latest");
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from('{"version":999}') });
  await expect(page.getByText("Unsupported save version", { exact: true })).toBeVisible();
  await expect.poll(async () => (await readProfiles(page)).profiles[0].current.progress.player.name).toBe("Latest");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Restore previous save" }).click();
  await waitSaved(page);
  await nav(page, "/profile");
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Original");
  await nav(page, "/settings");
  await page.getByLabel("Settings category").selectOption("Saves");
  page.once("dialog", dialog => dialog.accept());
  await input.setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: json });
  await expect(page.getByText("Backup restored.", { exact: true })).toBeVisible();
  await waitSaved(page);
  await nav(page, "/profile");
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Latest");
});

test("corrupt save is not overwritten and previous save can recover", async ({ page }) => {
  await seedBeforeBoot(page, { revision: 3, current: { version: 999 }, backup: v1("Recovery") });
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Save recovery"})).toBeVisible();
  expect(await readSlot(page)).toMatchObject({ revision: 3, current: { version: 999 } });
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Recover legacy backup" }).click();
  await waitSaved(page);
  await nav(page, "/profile");
  await expect(page.getByLabel("Player name", { exact: true })).toHaveValue("Recovery");
  expect(await readSlot(page)).toEqual({revision:3,current:{version:999},backup:v1("Recovery")});
});

test("two tabs cannot overwrite a newer revision", async ({ page, context }) => {
  await openGame(page);
  await createProfile(page, "Original");
  const second = await context.newPage();
  await openGame(second, "/profile");
  await expect(second.getByLabel("Player name", { exact: true })).toHaveValue("Original");
  await renameProfile(page, "First Writer");
  await second.getByLabel("Player name", { exact: true }).fill("Stale Writer");
  await second.getByRole("button", { name: "Save name" }).click();
  await expect(second.locator(".save-banner")).toContainText("Save changed in another tab");
  await expect.poll(async () => (await readProfiles(page)).profiles[0].current.progress.player.name).toBe("First Writer");
  await second.close({ runBeforeUnload: false });
});

test("storage denial exposes recovery and never silently starts a writable save",async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,"indexedDB",{get(){throw new DOMException("Storage denied","SecurityError");}});});
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Save recovery"})).toBeVisible();
  await expect(page.locator("main#main-content").getByRole("alert")).toContainText("Storage denied");
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export local recovery source"}).click();
  expect((await download).suggestedFilename()).toBe("pixeldrag-local-recovery.json");
  expect(await page.evaluate(()=>localStorage.getItem("pixeldrag-profiles-v1"))).toBeNull();
});

test("pause-on-blur preference, keyboard focus and audio preview smoke", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await openOwnedGame(page, "/play?view=bench");
  const diagnostics = page.getByRole("region", { name: "Game runtime diagnostics" });
  await page.getByRole("button", { name: "Start clock" }).click();
  await expect(diagnostics).toContainText("Status: running");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(diagnostics).toContainText("Status: paused");
  await nav(page, "/settings");
  await page.getByLabel("Pause when focus is lost").uncheck();
  await page.getByLabel("Settings category").selectOption("Audio");
  await page.getByLabel("Mute", { exact: true }).check();
  await page.getByRole("button", { name: "Test music volume" }).click();
  await page.getByRole("button", { name: "Test effects volume" }).click();
  await waitSaved(page);
  await nav(page, "/play?view=bench");
  await page.getByRole("button", { name: "Start clock" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(diagnostics).toContainText("Status: running");
  await page.getByRole("button", { name: "Pause clock" }).click();
  await page.getByRole("region", { name: "Driving controls" }).focus();
  await expect(page.getByRole("region", { name: "Driving controls" })).toBeFocused();
  expect(errors).toEqual([]);
});
