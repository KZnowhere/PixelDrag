import { test, expect } from "@playwright/test";
import { openOwnedGame, fundBuild, openGame, createProfile, waitSaved, readProfiles, nav } from "./helpers";

test("swap and convert an owned car, keep paint and tune across reloads", async ({ page }) => {
  await openGame(page);
  await createProfile(page, "Builder");
  await fundBuild(page);await page.reload();await waitSaved(page);
  await nav(page, "/shop");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Cars").click();
  await page.getByRole("button", { name: /Buy/ }).click();
  await page.getByRole("button", { name: /Confirm/ }).click();
  await page.getByText("Owned · Drive").click();
  await button("Performance").click();
  await page.getByLabel("Assembly").selectOption("Transmission");
  await page.getByLabel("Transmission", {exact:true}).selectOption("kd4-drag");
  await page.getByLabel("Assembly").selectOption("Drivetrain");
  await page.getByLabel("Drivetrain", { exact: true }).selectOption("AWD");
  await page.getByRole("button", { name: /Apply/ }).click();
  await waitSaved(page);
  await button("Appearance").click();
  await button("Ocean").click();
  await button("Apply").click();
  await waitSaved(page);
  await page.getByText("Tune", { exact: true }).click();
  await page.getByLabel("Tuning category").selectOption({ label: "AWD · Front torque" });
  await page.getByRole("slider").fill("45");
  await button("Save preset").click();
  await button("Reset").click();
  await button("Load").click();
  await expect(page.getByText("45 %")).toBeVisible();
  await button("Apply").click();
  await waitSaved(page);
  await page.reload();
  await page.getByLabel("Tuning category").selectOption({ label: "AWD · Front torque" });
  await expect(page.getByText("45 %")).toBeVisible();
  const data = await readProfiles(page);
  expect(data.profiles[0].current.progress.player).toMatchObject({
    progression: {
      vehicles: [
        { configuration: { engineId: "kd30-t", transmissionId: "kd4-drag", layout: "AWD" }, style: { paint: 4 }, tune: { split: 45 } },
      ],
    },
  });
});
test("standard gamepad navigation, triggers and disconnect are independent of keyboard input", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = Array<number>(17).fill(0);
    let connected = true;
    Object.defineProperty(navigator, "getGamepads", {
      value: () =>
        connected ? [{ connected: true, buttons: state.map((value) => ({ value, pressed: value > 0.5 })) }] : [],
    });
    window.addEventListener("pad", (e) => {
      const [i, n] = (e as CustomEvent).detail;
      if (i === -1) connected = false;
      else state[i] = n;
    });
  });
  const pad = async (i: number, n: number) =>
    page.evaluate(
      async ([index, value]) => {
        window.dispatchEvent(new CustomEvent("pad", { detail: [index, value] }));
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      },
      [i, n],
    );
  await openGame(page);
  await pad(13, 1);
  await pad(13, 0);
  await expect(page.locator(".driver")).toBeFocused();
  await openOwnedGame(page, "/play");
  await page.getByRole("button", { name: "Race · Solo" }).click();
  await pad(7, 0.68);
  const gas = page.locator('[data-action="throttle"]'),
    brake = page.locator('[data-action="brake"]');
  await expect(gas).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("s");
  await pad(-1, 0);
  await expect(gas).toHaveAttribute("aria-pressed", "false");
  await expect(brake).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.up("s");
});

test("purchase, remove and sell the last spare without duplicating the receipt", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openGame(page);
  await createProfile(page, "Mechanic");
  await nav(page, "/shop");
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/^Cars$/).click();
  await button(/^Buy/).click();
  await button(/^Confirm/).click();
  await page.getByText("Owned · Drive").waitFor();
  await button(/^Performance$/).click();
  await button(/^Buy/).click();
  await button(/^Confirm/).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(/^Inventory$/).click();
  await button(/^Install$/).click();
  await waitSaved(page);
  await expect(button(/^Sell/)).toBeDisabled();
  await button(/^Remove$/).click();
  await waitSaved(page);
  await button(/^Sell/).click();
  await button(/^Confirm/).click();
  await waitSaved(page);
  await expect(page.getByText(/No owned parts in this category/)).toBeVisible();
  expect((await readProfiles(page)).profiles[0].current.progress.player).toMatchObject({
    credits: 2500 - 360 + 180,
    progression: { parts: [] },
  });
  expect(errors).toEqual([]);
});
