import { expect, test } from "./fixtures/test";
import { migratePlannerState } from "../lib/storage/migrate";
import type { PlannerState } from "../lib/storage";
import type { Delivery } from "../lib/types";
import { suggestGroups } from "./helpers";

function delivery(id: string, latitude: number, longitude: number): Delivery {
  return {
    id,
    recipientName: `Recipient ${id}`,
    address: `${id} Test St`,
    latitude,
    longitude,
  };
}

const a = delivery("a", 40.767, -73.915);
const b = delivery("b", 40.768, -73.914);
const c = delivery("c", 40.769, -73.913);

/** A plan as an earlier version of the planner saved it: no bag counts,
 * settings from before the newer ones existed. */
const OLD_SAVE = {
  deliveries: [a, b, c],
  routes: [
    {
      id: "walk-0",
      name: "Walker 1",
      type: "walk",
      color: "#2563eb",
      stops: [
        { delivery: b, order: 1 },
        { delivery: a, order: 2 },
      ],
    },
  ],
  unassigned: [c],
  settings: { walkRadiusMiles: 0.6, bikeRadiusMiles: 2 },
  deliverySource: "mock",
};

test("a plan saved by an earlier version loads as it was", async ({ page }) => {
  await page.addInitScript((saved) => {
    window.localStorage.setItem("astoria-route-planner", JSON.stringify(saved));
  }, OLD_SAVE);
  await page.goto("/");

  await expect(page.getByTestId("total-count")).toHaveText("3");
  await expect(page.getByTestId("assigned-count")).toHaveText("2");
  await expect(page.getByTestId("unassigned-count")).toHaveText("1");

  // Same group, same stops, same order: nothing was regrouped.
  const card = page.locator("[data-route-id='walk-0']");
  await expect(card.getByLabel("Group name")).toHaveValue("Walker 1");
  await card.locator("div").first().click();
  await expect(card.locator("li[data-delivery-id]")).toHaveText([
    /Recipient b/,
    /Recipient a/,
  ]);
  await expect(card).toContainText("2 stops · 2 bags");
});

test("a first visit shows every delivery, none of them grouped", async ({
  page,
}) => {
  await page.goto("/");
  const total = await page.getByTestId("total-count").innerText();
  expect(Number(total)).toBeGreaterThan(0);
  await expect(page.getByTestId("unassigned-count")).toHaveText(total);
  await expect(page.getByTestId("assigned-count")).toHaveText("0");
  await expect(page.locator("[data-route-id]")).toHaveCount(0);
  // One pin per delivery, plus the pantry.
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(
    Number(total) + 1,
  );
});

test("migrating a damaged save keeps every delivery exactly once", () => {
  const state = migratePlannerState({
    ...OLD_SAVE,
    // "a" on two groups; "c" missing from both groups and unassigned.
    routes: [
      ...OLD_SAVE.routes,
      {
        id: "bike-0",
        name: "Biker 1",
        type: "bike",
        color: "",
        stops: [{ delivery: a, order: 5 }],
      },
    ],
    unassigned: [],
  } as unknown as PlannerState);

  const ids = [
    ...state.routes.flatMap((r) => r.stops.map((s) => s.delivery.id)),
    ...state.unassigned.map((d) => d.id),
  ];
  expect(ids.sort()).toEqual(["a", "b", "c"]);
  expect(state.routes[0].stops.map((s) => s.delivery.id)).toEqual(["b", "a"]);
  expect(state.routes[1].color).not.toBe("");
  expect(state.settings.walkRadiusMiles).toBe(0.6);
  expect(state.settings.groupingMethod).toBe("proximity");
});

test("totals update as soon as a delivery changes group", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  const assigned = Number(await page.getByTestId("assigned-count").innerText());

  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasText: /^\d+$/ })
    .first()
    // Enter, not a click: a neighbouring pin can overlap this one.
    .press("Enter");
  await page
    .locator(".leaflet-popup")
    .getByLabel("Move to")
    .selectOption("Not in a group");

  await expect(page.getByTestId("assigned-count")).toHaveText(
    `${assigned - 1}`,
  );
  await expect(page.getByTestId("unassigned-count")).toHaveText("1");
});

test("a group takes any number of stops, with no limit or warning", async ({
  page,
}) => {
  await page.goto("/");
  await suggestGroups(page);
  const groups = page.locator("[data-route-id]");
  const before = await groups.count();
  // A group of four becomes a bicycle group of four: not split up.
  const card = groups.filter({ hasText: "4 stops" }).first();
  await card.locator("div").first().click();
  await card.getByLabel("How this group travels").selectOption("bike");

  await expect(groups).toHaveCount(before);
  await expect(card).toContainText("Bicycle · 4 stops");
  await expect(page.getByText(/max|at most|limit/i)).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the map comes first and the main actions are in reach", async ({
    page,
  }) => {
    await page.goto("/");
    const map = page.locator(".leaflet-container");
    const create = page.getByRole("button", { name: "Create group" });
    await expect(map).toBeVisible();
    await expect(create).toBeVisible();
    const mapBox = (await map.boundingBox())!;
    expect(mapBox.width).toBeGreaterThan(300);
    expect(mapBox.y).toBeLessThan((await create.boundingBox())!.y);
    // Nothing wider than the screen.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});

test("reference workspace keeps controls outside the map at compact desktop size", async ({
  page,
}) => {
  await page.setViewportSize({ width: 733, height: 958 });
  await page.goto("/");
  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible();
  const mapBox = (await map.boundingBox())!;
  const groups = (await page
    .getByRole("complementary", { name: "Groups and deliveries" })
    .boundingBox())!;
  expect(groups.x).toBeGreaterThan(mapBox.x + mapBox.width);
  const totals = (await page
    .locator('dl[aria-label="Delivery totals"]')
    .boundingBox())!;
  expect(totals.y + totals.height).toBeLessThan(mapBox.y);
  for (const name of [
    "Select",
    "Lasso",
    "Polygon",
    "Box",
    "Move pins",
    "Add on map",
    "Pan",
  ]) {
    const button = (await page
      .getByRole("button", { name, exact: true })
      .boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(mapBox.y);
  }
  const picked = page.getByRole("region", { name: "Picked deliveries" });
  expect((await picked.boundingBox())!.y).toBeGreaterThanOrEqual(
    mapBox.y + mapBox.height,
  );
  await expect(
    picked.getByRole("button", { name: "New group" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Lasso", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Lasso", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pan", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Lasso", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("visible radius slider changes its guide without assigning deliveries", async ({
  page,
}) => {
  await page.goto("/");
  const assigned = await page.getByTestId("assigned-count").innerText();
  const slider = page.getByRole("slider", { name: "Bicycle radius slider" });
  await slider.fill("3");
  await expect(page.getByTestId("assigned-count")).toHaveText(assigned);
  await expect(
    page.getByRole("region", { name: "Travel radius overlays" }),
  ).toContainText("3 mi");
  await page.reload();
  await expect(slider).toHaveValue("3");
  await expect(page.getByTestId("assigned-count")).toHaveText(assigned);
});

test("the first route can be started and cancelled with the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Plan your first route" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Map guide" })).toHaveAttribute(
    "href",
    "/guide#understand-the-map",
  );
  const create = page.getByRole("button", {
    name: "Create group",
    exact: true,
  });
  await expect(create).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "New group" }),
  ).toBeInViewport();
  const pin = page.locator(".delivery-pin").first();
  await expect(pin).toHaveAccessibleName(/Not in a group/);
  await page
    .getByRole("button", { name: "Select", exact: true })
    .press("Enter");
  await pin.press("Space");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await pin.press("Enter");
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await create.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Create group" });
  await expect(dialog.getByLabel("Name")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("radio", { name: "Walking" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();
  await expect(page.getByTestId("assigned-count")).toHaveText("0");
});

test("the planner and its previews fit a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript((saved) => {
    window.localStorage.setItem("astoria-route-planner", JSON.stringify(saved));
  }, OLD_SAVE);
  await page.goto("/");
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  const print = page.getByRole("link", { name: "Print", exact: true });
  const share = page.getByRole("link", { name: "Share", exact: true });
  await expect(print).toBeVisible();
  expect((await print.boundingBox())!.y).toBe((await share.boundingBox())!.y);
  await page.getByRole("button", { name: "Polygon" }).click();
  await expect(
    page.getByRole("button", { name: "Finish", exact: true }),
  ).toBeVisible();
  await fits();
  await share.click();
  await page
    .getByRole("combobox", { name: "Route", exact: true })
    .selectOption({ index: 1 });
  await expect(page.getByRole("article")).toBeVisible();
  await fits();
  await page.getByRole("link", { name: "Back to planner" }).click();
  await print.click();
  await expect(
    page.getByRole("button", { name: "Print", exact: true }),
  ).toBeEnabled();
  await fits();
  await page.getByRole("link", { name: "Map sheets" }).click();
  await expect(
    page.getByRole("heading", { name: "Print map sheets" }),
  ).toBeVisible();
  await fits();
});
