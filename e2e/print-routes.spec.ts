import { expect, test } from "./fixtures/test";
import { suggestGroups } from "./helpers";
import { buildRouteSheet, buildRouteSheets } from "../lib/route-sheet";
import { stopSignature } from "../lib/routing/geometryCache";
import { PANTRY } from "../lib/types";
import {
  fakeDelivery,
  fakeRoute,
  LONG_GROUP,
  pdfPageCount,
  seedPlan,
  THREE_GROUPS,
} from "./fixtures/route-plan";

test.describe("route sheet data", () => {
  test("numbers stops in the route's order and totals bags", () => {
    const route = fakeRoute("r", "Walker 1", [
      fakeDelivery(3, { phone: "555-0100", altPhone: "555-0100" }),
      fakeDelivery(1, { recipientName: "  ", language: "Bengali, English" }),
    ]);
    // `order` can lag behind the array mid-edit; the array wins.
    route.stops[0].order = 2;
    route.stops[1].order = 1;

    const sheet = buildRouteSheet(route, PANTRY);
    expect(sheet.stops.map((s) => [s.number, s.address])).toEqual([
      [1, fakeDelivery(3).address],
      [2, fakeDelivery(1).address],
    ]);
    expect(sheet.stops[0].phones).toEqual(["555-0100"]);
    expect(sheet.stops[1].recipientName).toBe("Unnamed");
    expect(sheet.stops[1].languages).toEqual(["Bengali", "English"]);
    expect(sheet.bagTotal).toBe(2);
    expect(sheet.modeLabel).toBe("Walking");
    expect(sheet.distanceLabel).toMatch(/straight line/);
  });

  test("skips empty routes and can pick one", () => {
    const routes = THREE_GROUPS.routes;
    expect(buildRouteSheets(routes, PANTRY).map((s) => s.name)).toEqual([
      "Walker A",
      "Walker B",
      "Biker C",
    ]);
    expect(
      buildRouteSheets(routes, PANTRY, "walk-b").map((s) => s.name),
    ).toEqual(["Walker B"]);
    expect(buildRouteSheets(routes, PANTRY, "missing")).toEqual([]);
  });

  test("leaves out fields volunteers don't need", () => {
    const route = fakeRoute("r", "R", [
      fakeDelivery(1, { sheetRow: 7, pantryRoute: "Walker 9" }),
    ]);
    const stop = buildRouteSheet(route, PANTRY).stops[0];
    expect(stop).not.toHaveProperty("sheetRow");
    expect(stop).not.toHaveProperty("pantryRoute");
    expect(stop).not.toHaveProperty("id");
  });
});

test("preview shows every group in order with its stops", async ({ page }) => {
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/print/routes");

  const sheets = page.locator(".route-sheet");
  await expect(sheets).toHaveCount(3);
  await expect(sheets.locator("h2")).toHaveText([
    "Walker A",
    "Walker B",
    "Biker C",
  ]);
  const first = sheets.first();
  await expect(first).toContainText("Walking · 3 stops · 3 bags");
  await expect(first).toContainText("Start: Astoria Food Pantry");
  await expect(first.locator("tbody tr")).toHaveCount(3);
  await expect(first.locator("tbody tr").first()).toContainText("Apt 2F");
  await expect(first.locator("tbody tr").first()).toContainText("Ring twice");
  await expect(first.locator("tbody tr").first()).toContainText(
    "Text · English, Spanish",
  );
  await expect(first.locator("tbody tr").nth(1)).toContainText(
    "Note: Leave with neighbor in 2R",
  );
  await expect(sheets.nth(2)).toContainText("Bicycle · 2 stops · 2 bags");
});

test("one group can be picked; the URL holds only its id", async ({ page }) => {
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/print/routes");
  await page.getByLabel("Routes").selectOption({ label: "Walker B (2)" });
  await expect(page).toHaveURL(/\/print\/routes\?route=walk-b$/);
  await expect(page.locator(".route-sheet")).toHaveCount(1);
  await expect(page.locator(".route-sheet h2")).toHaveText("Walker B");

  await page.goto("/print/routes?route=gone");
  await expect(page.getByText(/isn.t in the plan anymore/)).toBeVisible();
});

test("print hides controls and prints one Letter page per small group", async ({
  page,
}) => {
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/print/routes");
  await expect(page.locator(".route-sheet")).toHaveCount(3);

  await expect(page.locator(".route-sheet-map")).toHaveCount(
    await page.locator(".route-sheet").count(),
  );
  await expect(
    page.getByRole("button", { name: "Print", exact: true }),
  ).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByLabel("Routes")).toBeHidden();
  await expect(page.locator(".route-sheet").first()).toBeVisible();

  const pdf = await page.pdf({ format: "Letter", preferCSSPageSize: true });
  // Each group starts on a new page, with no blank page between or after.
  expect(pdfPageCount(pdf)).toBe(3);
  // 8.5 x 11 in portrait is 612 x 792 points.
  expect(pdf.toString("latin1")).toMatch(/\/MediaBox\s*\[\s*0 0 612 792\s*\]/);
});

test("a long group flows onto more pages without splitting rows", async ({
  page,
}) => {
  await seedPlan(page, LONG_GROUP);
  await page.goto("/print/routes");
  await expect(page.locator(".route-sheet tbody tr")).toHaveCount(45);

  await expect(page.locator(".route-sheet-map")).toHaveCount(
    await page.locator(".route-sheet").count(),
  );
  await expect(
    page.getByRole("button", { name: "Print", exact: true }),
  ).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  // Every row is fully laid out (nothing clipped by a fixed height).
  const clipped = await page.$$eval(
    ".route-sheet tbody td",
    (cells) => cells.filter((c) => c.scrollHeight > c.clientHeight + 1).length,
  );
  expect(clipped).toBe(0);
  const pdf = await page.pdf({ format: "Letter", preferCSSPageSize: true });
  const pages = pdfPageCount(pdf);
  expect(pages).toBeGreaterThanOrEqual(2);
  expect(pages).toBeLessThanOrEqual(8);
});

test("the planner's Print button opens the route sheets", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  await page.getByRole("link", { name: "Print", exact: true }).click();
  await expect(page).toHaveURL(/\/print\/routes$/);
  await expect(page.locator(".route-sheet").first()).toBeVisible();
});

test("each printed route includes its own numbered map and attribution", async ({
  page,
}) => {
  const plan = structuredClone(THREE_GROUPS);
  const route = plan.routes[0];
  route.geometry = {
    path: [
      [PANTRY.latitude, PANTRY.longitude],
      [40.767, -73.916],
      [40.768, -73.917],
    ],
    distanceMeters: 1000,
    durationSeconds: 600,
    stopIdsSignature: stopSignature(route),
  };
  await seedPlan(page, plan);
  await page.goto("/print/routes");
  await expect(
    page.getByRole("button", { name: "Print", exact: true }),
  ).toBeEnabled();
  const maps = page.locator(".route-sheet-map");
  await expect(maps).toHaveCount(3);
  await expect(maps.first()).toHaveAttribute("data-path-kind", "street");
  await expect(maps.nth(1)).toHaveAttribute("data-path-kind", "straight-line");
  await expect(maps.first().locator(".route-sheet-pin")).toHaveText([
    "1",
    "2",
    "3",
    "P",
  ]);
  await expect(maps.first()).toContainText("openstreetmap.org/copyright");
  await page.getByLabel("Routes").selectOption({ label: "Walker B (2)" });
  await expect(maps).toHaveCount(1);
  await expect(maps.first()).toHaveAccessibleName("Route map for Walker B");
  await expect(maps.first().locator(".route-sheet-pin")).toHaveText([
    "1",
    "2",
    "P",
  ]);
});

test("failed map tiles keep the delivery list printable and explain the missing map", async ({
  page,
}) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/print/routes?route=walk-a");
  await expect(
    page.getByRole("button", { name: "Print", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".route-sheet-map")).toContainText(
    "Base map incomplete",
  );
  await expect(page.locator(".route-sheet tbody tr")).toHaveCount(3);
});
