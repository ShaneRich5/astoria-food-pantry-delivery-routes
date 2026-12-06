import { expect, test, type Page } from "./fixtures/test";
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

  // Walking and bicycle rings are on at their recommended distances.
  // Driving has no suggested distance, so it's off until one is entered.
  await expect(ring(page, "walk")).toHaveCount(1);
  await expect(ring(page, "bike")).toHaveCount(1);
  await expect(ring(page, "drive")).toHaveCount(0);
  await expect(panel.getByLabel("Walking distance in miles")).toHaveValue(
    "0.5",
  );
  await expect(panel.getByLabel("Bicycle distance in miles")).toHaveValue("2");
  await expect(panel).toContainText("Recommended: 0.5 mi");
  await expect(panel).toContainText("Recommended: 2 mi");
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue("");
  await expect(
    panel.getByRole("checkbox", { name: "Show driving ring" }),
  ).toBeDisabled();

  // Giving driving a distance draws it.
  await panel.getByLabel("Driving distance in miles").fill("3");
  await expect(ring(page, "drive")).toHaveCount(1);
  await expect(
    panel.getByRole("checkbox", { name: "Show driving ring" }),
  ).toBeChecked();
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

  // A ring moved off its recommended distance can go back in one click.
  await panel.getByLabel("Bicycle distance in miles").fill("1.5");
  await expect(ring(page, "bike")).toHaveCount(1);
  await panel
    .getByRole("button", { name: "Use the recommended bicycle distance" })
    .click();
  await expect(panel.getByLabel("Bicycle distance in miles")).toHaveValue("2");
  await panel.getByLabel("Bicycle distance in miles").fill("1.5");

  // Closing it leaves a key: each ring with a distance, on or off.
  await panel.getByRole("button", { name: "Done" }).click();
  const key = page.getByRole("group", { name: "Distance rings key" });
  const toggle = (name: string) =>
    key.getByRole("button", { name: new RegExp(`^${name}`) });
  await expect(toggle("Bicycle · 1.5 mi")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(toggle("Driving · 2.75 mi")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(toggle("Walking")).toHaveAttribute("aria-pressed", "false");

  // And it's all still there after a reload.
  await page.reload();
  await expect(ring(page, "bike")).toHaveCount(1);
  await expect(ring(page, "drive")).toHaveCount(1);
  await expect(ring(page, "walk")).toHaveCount(0);
});

test("one tap on the key shows or hides a ring", async ({ page }) => {
  await page.goto("/");
  const key = page.getByRole("group", { name: "Distance rings key" });
  const walking = key.getByRole("button", { name: /^Walking/ });
  await expect(walking).toHaveAttribute("aria-pressed", "true");
  await expect(ring(page, "walk")).toHaveCount(1);

  await walking.click();
  await expect(walking).toHaveAttribute("aria-pressed", "false");
  await expect(ring(page, "walk")).toHaveCount(0);
  // The bicycle ring is left as it was.
  await expect(ring(page, "bike")).toHaveCount(1);

  await walking.click();
  await expect(ring(page, "walk")).toHaveCount(1);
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
  await panel.getByLabel("Driving distance in miles").fill("0.4");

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
  // Plans from before the bicycle ring was shown by default get it once.
  await expect(ring(page, "bike")).toHaveCount(1);
  // Driving has no suggested distance, so it starts empty.
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue("");
});

test("older plans drop the driving distance nobody chose", async ({ page }) => {
  await page.addInitScript(() => {
    // Seed the old save once, so the reload below reads what was saved.
    if (window.sessionStorage.getItem("seeded")) return;
    window.sessionStorage.setItem("seeded", "1");
    window.localStorage.setItem(
      "astoria-route-planner",
      JSON.stringify({
        deliveries: [],
        routes: [],
        unassigned: [],
        settings: {
          walkRadiusMiles: 0.5,
          bikeRadiusMiles: 2,
          driveRadiusMiles: 3,
          showWalkRadius: true,
          showBikeRadius: false,
          showDriveRadius: false,
        },
        deliverySource: "mock",
      }),
    );
  });
  await page.goto("/");
  await expect(ring(page, "bike")).toHaveCount(1);
  await expect(ring(page, "drive")).toHaveCount(0);
  await page.getByRole("button", { name: /Distance rings/ }).click();
  const panel = page.getByRole("region", { name: "Distance rings" });
  await expect(panel.getByLabel("Driving distance in miles")).toHaveValue("");

  // Turning the bicycle ring off now sticks across a reload.
  await panel.getByRole("checkbox", { name: "Show bicycle ring" }).uncheck();
  await expect(ring(page, "bike")).toHaveCount(0);
  await page.reload();
  await expect(ring(page, "walk")).toHaveCount(1);
  await expect(ring(page, "bike")).toHaveCount(0);
});

test("a driving ring someone turned on keeps its distance", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "astoria-route-planner",
      JSON.stringify({
        deliveries: [],
        routes: [],
        unassigned: [],
        settings: {
          walkRadiusMiles: 0.5,
          bikeRadiusMiles: 2,
          driveRadiusMiles: 3,
          showDriveRadius: true,
        },
        deliverySource: "mock",
      }),
    );
  });
  await page.goto("/");
  await expect(ring(page, "drive")).toHaveCount(1);
});

test("typed distances are kept to something drawable", () => {
  expect(clampRadiusMiles(0)).toBe(0.1);
  expect(clampRadiusMiles(-2)).toBe(0.1);
  expect(clampRadiusMiles(500)).toBe(20);
  expect(clampRadiusMiles(1.234)).toBe(1.23);
  expect(clampRadiusMiles(Number.NaN)).toBe(0.1);
});
