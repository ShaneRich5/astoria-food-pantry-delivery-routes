import { expect, test, type Page } from "@playwright/test";
import { clampRadiusMiles } from "../lib/radiusGuides";
import { suggestGroups } from "./helpers";

const RING_COLOR = { walk: "#374151", bike: "#6b7280", drive: "#78716c" };

function ring(page: Page, kind: keyof typeof RING_COLOR) {
  return page.locator(`path[stroke="${RING_COLOR[kind]}"]`);
}

async function ringWidth(page: Page, kind: keyof typeof RING_COLOR) {
  return (await ring(page, kind).boundingBox())!.width;
}

test("each ring is shown, hidden and sized on its own", async ({ page }) => {
  await page.goto("/");
  // Folded away to a small key until it's wanted.
  const panel = page.getByRole("region", { name: "Distance rings" });
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: /Distance rings/ }).click();
  await expect(panel).toBeVisible();

  // Walking is on by default at half a mile; the others are off.
  await expect(ring(page, "walk")).toHaveCount(1);
  await expect(ring(page, "bike")).toHaveCount(0);
  await expect(ring(page, "drive")).toHaveCount(0);
  await expect(panel.getByLabel("Walking distance in miles")).toHaveValue(
    "0.5",
  );
  await expect(panel.getByLabel("Bicycle distance in miles")).toHaveValue("2");
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue("3");

  await panel.getByRole("checkbox", { name: "Show driving ring" }).check();
  await expect(ring(page, "drive")).toHaveCount(1);
  await panel.getByRole("checkbox", { name: "Show walking ring" }).uncheck();
  await expect(ring(page, "walk")).toHaveCount(0);
  await expect(ring(page, "drive")).toHaveCount(1);

  // Zoom out so the whole driving ring is on screen, then grow it.
  await page.locator(".leaflet-control-zoom-out").click();
  await page.locator(".leaflet-control-zoom-out").click();
  await page.waitForTimeout(500);
  const before = await ringWidth(page, "drive");
  await panel.getByRole("button", { name: "Smaller driving ring" }).click();
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue(
    "2.75",
  );
  await expect.poll(() => ringWidth(page, "drive")).toBeLessThan(before);

  await panel.getByLabel("Bicycle distance in miles").fill("1.5");
  await panel.getByRole("checkbox", { name: "Show bicycle ring" }).check();
  await expect(ring(page, "bike")).toHaveCount(1);

  // Closing it leaves a key of what's shown.
  await panel.getByRole("button", { name: "Done" }).click();
  const key = page.getByRole("button", { name: /Distance rings/ });
  await expect(key).toContainText("Bicycle · 1.5 mi");
  await expect(key).toContainText("Driving · 2.75 mi");
  await expect(key).not.toContainText("Walking");

  // And it's all still there after a reload.
  await page.reload();
  await expect(ring(page, "bike")).toHaveCount(1);
  await expect(ring(page, "drive")).toHaveCount(1);
  await expect(ring(page, "walk")).toHaveCount(0);
});

test("rings never change who is in which group", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  const counts = async () => [
    await page.getByTestId("assigned-count").innerText(),
    await page.getByTestId("unassigned-count").innerText(),
    await page.locator("[data-route-id]").allInnerTexts(),
  ];
  const before = await counts();

  await page.getByRole("button", { name: /Distance rings/ }).click();
  const panel = page.getByRole("region", { name: "Distance rings" });
  await panel.getByLabel("Walking distance in miles").fill("0.2");
  await panel.getByLabel("Bicycle distance in miles").fill("0.3");
  await panel.getByRole("checkbox", { name: "Show bicycle ring" }).check();
  await panel.getByRole("checkbox", { name: "Show driving ring" }).check();

  expect(await counts()).toEqual(before);
  // No message or warning about anyone being outside a ring.
  await expect(page.getByRole("status")).toHaveText(/^Suggested/);
  await expect(page.locator(".leaflet-container")).not.toContainText(
    /outside|too far|warning/i,
  );
});

test("a distance someone already saved is kept", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "astoria-route-planner",
      JSON.stringify({
        deliveries: [],
        routes: [],
        unassigned: [],
        settings: { walkRadiusMiles: 0.75, bikeRadiusMiles: 1.7 },
        deliverySource: "mock",
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Distance rings/ }).click();
  const panel = page.getByRole("region", { name: "Distance rings" });
  await expect(panel.getByLabel("Walking distance in miles")).toHaveValue(
    "0.75",
  );
  await expect(panel.getByLabel("Bicycle distance in miles")).toHaveValue(
    "1.7",
  );
  // Driving is new, so it starts at its default.
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue("3");
});

test("typed distances are kept to something drawable", () => {
  expect(clampRadiusMiles(0)).toBe(0.1);
  expect(clampRadiusMiles(-2)).toBe(0.1);
  expect(clampRadiusMiles(500)).toBe(20);
  expect(clampRadiusMiles(1.234)).toBe(1.23);
  expect(clampRadiusMiles(Number.NaN)).toBe(0.1);
});
