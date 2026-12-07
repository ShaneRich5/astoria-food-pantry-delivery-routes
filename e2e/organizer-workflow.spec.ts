import { expect, test, type Page } from "./fixtures/test";
import type { Locator } from "@playwright/test";
import {
  EAST,
  FAR,
  IMPORT_CSV,
  IMPORTED_NAMES,
  INITIAL_DELIVERIES,
  NORTH,
  SAME_ADDRESS,
  STORAGE_KEY,
  ungroupedPlan,
} from "./fixtures/review-plan";
import OLD_DESIGN_SAVE from "./fixtures/old-design-save.json";

/**
 * The organizer's whole day in the redesigned planner (#50), with the same
 * fictional data as the before/after screenshots in docs/redesign-review.
 */

function seed(page: Page, plan: object = ungroupedPlan()) {
  return page.addInitScript(
    ({ key, plan }) => {
      // Only on the first load, so a reload shows what the planner saved.
      if (window.sessionStorage.getItem("seeded")) return;
      window.sessionStorage.setItem("seeded", "1");
      window.localStorage.setItem(key, JSON.stringify(plan));
    },
    { key: STORAGE_KEY, plan },
  );
}

const pin = (page: Page, id: string) =>
  page.locator(".leaflet-marker-icon", {
    has: page.locator(`[data-delivery-id="${id}"]`),
  });
const sameAddressPin = (page: Page) =>
  page.locator(".leaflet-marker-icon", {
    has: page.locator("[data-stack-count='2']"),
  });
const groups = (page: Page) => page.locator("[data-route-id]");
const picked = (page: Page) =>
  page.getByRole("region", { name: "Picked deliveries" });
const editing = (page: Page) => page.getByRole("region", { name: /^Editing / });
const stopNames = (card: Locator) =>
  card.locator("li[data-delivery-id] div.font-medium").allInnerTexts();
const names = (deliveries: { recipientName: string }[]) =>
  deliveries.map((d) => d.recipientName);

async function openCard(card: Locator) {
  if ((await card.getAttribute("data-expanded")) !== "true") {
    await card.locator("div").first().click();
  }
}

async function chooseTool(page: Page, name: string) {
  const label =
    name === "Tap pins"
      ? "Select"
      : name === "Draw around"
        ? "Lasso"
        : name === "Corners (shape)"
          ? "Polygon"
          : name;
  await page.getByRole("button", { name: label, exact: true }).click();
}

async function importCsv(page: Page) {
  await page.getByLabel("CSV file to add deliveries from").setInputFiles({
    name: "new-deliveries.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(IMPORT_CSV),
  });
}

test("import, pick, group, tap-edit, undo, share and print, start to finish", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/");
  const total = INITIAL_DELIVERIES.length;
  await expect(page.getByTestId("total-count")).toHaveText(`${total}`);
  await expect(page.getByTestId("assigned-count")).toHaveText("0");

  // Import: three more, nothing grouped for them.
  await importCsv(page);
  await expect(page.getByTestId("total-count")).toHaveText(`${total + 3}`);
  await expect(page.getByTestId("unassigned-count")).toHaveText(`${total + 3}`);
  await expect(groups(page)).toHaveCount(0);
  for (const name of IMPORTED_NAMES) {
    await expect(page.getByText(name).first()).toBeVisible();
  }

  // Pick four pins and make them a walking group.
  await chooseTool(page, "Tap pins");
  for (const d of NORTH) await pin(page, d.id).dispatchEvent("click");
  await expect(picked(page)).toContainText("4 deliveries picked · 4 bags");
  await picked(page).getByRole("button", { name: "New group" }).click();
  const dialog = page.getByRole("dialog", { name: "Create group" });
  await expect(dialog.getByLabel("Name")).toHaveValue("Walker 1");
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(groups(page)).toHaveCount(1);
  const walker = groups(page).first();
  await expect(walker).toContainText("Walking · 4 stops · 4 bags");
  await expect(
    page.getByRole("button", { name: "Done selecting" }),
  ).toHaveCount(0);

  // The other way round: create a bicycle group, then tap its pins in.
  await page.getByRole("button", { name: "Create group" }).first().click();
  await dialog.getByText("Bicycle", { exact: true }).click();
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(editing(page)).toContainText("Editing Biker 1");
  for (const d of FAR) await pin(page, d.id).dispatchEvent("click");
  // One of them takes two bags.
  await expect(editing(page)).toContainText("2 stops · 3 bags");
  await editing(page)
    .getByRole("button", { name: "Done", exact: true })
    .click();
  const biker = groups(page).nth(1);
  await expect(biker).toContainText("Bicycle · 2 stops · 3 bags");
  await expect(page.getByTestId("assigned-count")).toHaveText("6");

  // Tap-edit the walking group: one tap adds, the status says where.
  await openCard(walker);
  await walker.getByRole("button", { name: "Edit pins" }).click();
  await pin(page, EAST[0].id).dispatchEvent("click");
  await expect(walker).toContainText("5 stops · 5 bags");
  await expect(page.getByTestId("assigned-count")).toHaveText("7");
  await expect(page.getByRole("status").first()).toHaveText(
    /^Added Gus Example to Walker 1 as stop \d\.$/,
  );

  // Undo takes it back out, totals and all.
  await editing(page).getByRole("button", { name: "Undo" }).click();
  await expect(walker).toContainText("4 stops · 4 bags");
  await expect(page.getByTestId("assigned-count")).toHaveText("6");
  await editing(page)
    .getByRole("button", { name: "Done", exact: true })
    .click();
  await expect(editing(page)).toHaveCount(0);

  // Put the stops in order; who's in the group doesn't change.
  await openCard(walker);
  const before = await stopNames(walker);
  await walker.getByRole("button", { name: "Suggest stop order" }).click();
  await expect(page.getByRole("status").first()).toContainText(
    /Who's in it didn't change|already in the shortest order/,
  );
  const order = await stopNames(walker);
  expect([...order].sort()).toEqual([...before].sort());
  expect([...order].sort()).toEqual(names(NORTH).sort());

  // No capacity rules anywhere in the normal workflow.
  await expect(
    page.getByText(/capacity|too many|over the limit|max \d/i),
  ).toHaveCount(0);

  // Share: the walking group, in this order, and nothing else.
  await page.getByRole("link", { name: "Share", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Route" })
    .selectOption({ label: "Walker 1 (4 stops)" });
  const preview = page.getByRole("article", {
    name: "Walker 1 route preview",
  });
  const shared = preview.getByRole("listitem");
  await expect(shared).toHaveCount(4);
  for (const [i, name] of order.entries()) {
    await expect(shared.nth(i)).toContainText(name);
  }
  for (const other of [...FAR, ...EAST, ...SAME_ADDRESS]) {
    await expect(preview).not.toContainText(other.recipientName);
  }

  // Print: both groups, same members, same order, right bag totals.
  await page.goto("/print/routes");
  const sheets = page.locator(".route-sheet");
  await expect(sheets.locator("h2")).toHaveText(["Walker 1", "Biker 1"]);
  await expect(sheets.first()).toContainText("4 stops · 4 bags");
  await expect(sheets.nth(1)).toContainText("2 stops · 3 bags");
  const rows = sheets.first().locator("tbody tr");
  await expect(rows).toHaveCount(4);
  for (const [i, name] of order.entries()) {
    await expect(rows.nth(i)).toContainText(name);
    await expect(rows.nth(i).locator("td").first()).toHaveText(`${i + 1}`);
  }
  await expect(sheets.nth(1).locator("tbody tr")).toHaveCount(2);

  // And all of it is still there after closing and reopening.
  await page.goto("/");
  await expect(page.getByTestId("total-count")).toHaveText(`${total + 3}`);
  await expect(page.getByTestId("assigned-count")).toHaveText("6");
  await openCard(groups(page).first());
  expect(await stopNames(groups(page).first())).toEqual(order);
});

test.describe("deliveries at the same address (#21)", () => {
  test("share one pin, get picked, grouped and printed together", async ({
    page,
  }) => {
    await seed(page);
    await page.goto("/");
    // Two deliveries, one pin, neither lost nor merged.
    await expect(sameAddressPin(page)).toHaveCount(1);
    await expect(page.getByTestId("total-count")).toHaveText(
      `${INITIAL_DELIVERIES.length}`,
    );

    // Picking the pin picks both households.
    await chooseTool(page, "Tap pins");
    await sameAddressPin(page).dispatchEvent("click");
    await expect(picked(page)).toContainText("2 deliveries picked · 2 bags");
    await picked(page).getByRole("button", { name: "New group" }).click();
    await page
      .getByRole("dialog", { name: "Create group" })
      .getByRole("button", { name: "Create group" })
      .click();
    const card = groups(page).first();
    await expect(card).toContainText("2 stops · 2 bags");

    // Tapping the shared pin while editing another group moves both: the
    // building is never split between two volunteers by a tap.
    await page.getByRole("button", { name: "Create group" }).first().click();
    await page
      .getByRole("dialog", { name: "Create group" })
      .getByRole("button", { name: "Create group" })
      .click();
    await sameAddressPin(page).dispatchEvent("click");
    await expect(editing(page)).toContainText("2 stops");
    await expect(card).toContainText("0 stops");
    await editing(page).getByRole("button", { name: "Undo" }).click();
    await expect(card).toContainText("2 stops · 2 bags");
    await editing(page)
      .getByRole("button", { name: "Done", exact: true })
      .click();

    // Each one can still be moved on its own, from the pin's list.
    await sameAddressPin(page).dispatchEvent("click");
    const popup = page.locator(".leaflet-popup");
    await expect(popup).toContainText("2 deliveries at 40 Sample Blvd");
    await expect(popup).toContainText("Eli Testcase · Apt 1A");
    await expect(popup).toContainText("Fay Testcase · Apt 3C");

    await page.goto("/print/routes");
    const sheet = page.locator(".route-sheet").first();
    await expect(sheet.locator("tbody tr")).toHaveCount(2);
    await expect(sheet).toContainText("Apt 1A");
    await expect(sheet).toContainText("Apt 3C");
  });
});

test.describe("a plan saved by the old design", () => {
  test("loads without losing a delivery, a group, an order or a setting", async ({
    page,
  }) => {
    await seed(page, OLD_DESIGN_SAVE);
    await page.goto("/");

    const all = OLD_DESIGN_SAVE.deliveries.length;
    const grouped = OLD_DESIGN_SAVE.routes.reduce(
      (n, r) => n + r.stops.length,
      0,
    );
    await expect(page.getByTestId("total-count")).toHaveText(`${all}`);
    await expect(page.getByTestId("assigned-count")).toHaveText(`${grouped}`);
    await expect(page.getByTestId("unassigned-count")).toHaveText(
      `${all - grouped}`,
    );

    for (const saved of OLD_DESIGN_SAVE.routes) {
      const card = page.locator(`[data-route-id="${saved.id}"]`);
      await openCard(card);
      await expect(card.getByLabel("Group name")).toHaveValue(saved.name);
      await expect(card).toContainText(
        saved.type === "bike" ? "Bicycle" : "Walking",
      );
      // Same stops in the same order, even the hand-made one.
      expect(await stopNames(card)).toEqual(
        saved.stops.map((s) => s.delivery.recipientName),
      );
      if (saved.locked) {
        await expect(
          card.getByRole("button", { name: /^Locked/ }),
        ).toBeVisible();
      }
      await card.locator("div").first().click();
    }

    // Distances the organizer typed in survive; nothing was regrouped by
    // the new ring defaults.
    await page.getByRole("button", { name: /Distance rings/ }).click();
    await expect(page.getByLabel("Walking distance in miles")).toHaveValue(
      `${OLD_DESIGN_SAVE.settings.walkRadiusMiles}`,
    );
    await expect(page.getByLabel("Bicycle distance in miles")).toHaveValue(
      `${OLD_DESIGN_SAVE.settings.bikeRadiusMiles}`,
    );

    // And print reads it the same way.
    await page.goto("/print/routes");
    const sheets = page.locator(".route-sheet");
    await expect(sheets.locator("h2")).toHaveText(
      OLD_DESIGN_SAVE.routes.map((r) => r.name),
    );
    for (const [i, saved] of OLD_DESIGN_SAVE.routes.entries()) {
      const rows = sheets.nth(i).locator("tbody tr");
      await expect(rows).toHaveCount(saved.stops.length);
      for (const [j, stop] of saved.stops.entries()) {
        await expect(rows.nth(j)).toContainText(stop.delivery.recipientName);
      }
    }
  });
});

test.describe("on a phone, by touch", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  /** Zooms in on a few pins with a double-tap on the map beside them, then
   * pans the map down with the arrow key so they clear the toolbar that
   * sits over the top of it. */
  async function zoomInOn(page: Page, deliveries: { id: string }[]) {
    const boxes = await Promise.all(
      deliveries.map((d) => pin(page, d.id).boundingBox()),
    );
    const xs = boxes.map((b) => b!.x + b!.width / 2);
    const ys = boxes.map((b) => b!.y + b!.height / 2);
    await page.mouse.dblclick(
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...ys) + Math.max(...ys)) / 2,
    );
    await page.waitForTimeout(600);
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(400);
  }

  /** Taps until `then` shows. Straight after a drawn loop, the emulated
   * phone can read the next tap as part of the same gesture and give no
   * click; a person's second try is what this stands for. */
  async function tapUntil(target: Locator, then: Locator) {
    await expect(async () => {
      if (!(await then.isVisible())) await target.tap();
      await expect(then).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  }

  /** Draws a loop with one finger, through the browser's touch input. */
  async function fingerLoop(page: Page, around: Locator[]) {
    const boxes = await Promise.all(around.map((p) => p.boundingBox()));
    const xs = boxes.map((b) => b!.x + b!.width / 2);
    const ys = boxes.map((b) => b!.y + b!.height / 2);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const r =
      Math.max(...xs.map((x, i) => Math.hypot(x - cx, ys[i] - cy))) + 18;
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      x?: number,
      y?: number,
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: y! }],
      });
    await touch("touchStart", cx + r, cy);
    for (let i = 1; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      await touch("touchMove", cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    await touch("touchEnd");
  }

  test("tap pins to pick, draw around with a finger, tap-edit a group", async ({
    page,
  }) => {
    await seed(page);
    await page.goto("/");
    await page.locator(".leaflet-container").scrollIntoViewIfNeeded();
    // The map opens fitted to every delivery. Zoom in on the north cluster
    // (a double-tap on empty map zooms around that spot) so its pins sit
    // clear of the picked bar that appears over the top of the map.
    await zoomInOn(page, NORTH);

    // Real taps on the pins.
    await chooseTool(page, "Tap pins");
    await pin(page, NORTH[0].id).tap();
    // The bar opens above the map and the map settles under it; tap the
    // next pin once it has.
    await expect(picked(page)).toContainText("1 delivery picked");
    await page.waitForTimeout(400);
    await pin(page, NORTH[1].id).tap();
    await expect(picked(page)).toContainText("2 deliveries picked");
    await pin(page, NORTH[0].id).tap();
    await expect(picked(page)).toContainText("1 delivery picked");
    await picked(page).getByRole("button", { name: "Clear" }).tap();
    await expect(picked(page)).toContainText("0 deliveries picked");
    await page.getByRole("button", { name: "Done selecting" }).tap();

    // A loop drawn with a finger picks what's inside it.
    await chooseTool(page, "Draw around");
    await fingerLoop(
      page,
      NORTH.map((d) => pin(page, d.id)),
    );
    await expect(picked(page)).toContainText("4 deliveries picked");
    const dialog = page.getByRole("dialog", { name: "Create group" });
    await tapUntil(
      picked(page).getByRole("button", { name: "New group" }),
      dialog,
    );
    await dialog.getByRole("button", { name: "Create group" }).tap();
    const card = groups(page).first();
    await expect(card).toContainText("4 stops · 4 bags");
    // Making the group put the Select tool down.
    await expect(
      page.getByRole("button", { name: "Done selecting" }),
    ).toHaveCount(0);

    // Edit pins by touch: a tap on a member takes it out, Undo puts it back.
    await card.locator("div").first().tap();
    await card.getByRole("button", { name: "Edit pins" }).tap();
    // The banner sits above the map, not over it, so any member pin can be
    // tapped, including the one farthest from the pantry.
    await page.locator(".leaflet-container").scrollIntoViewIfNeeded();
    const banner = (await editing(page).boundingBox())!;
    const mapBox = (await page.locator(".leaflet-container").boundingBox())!;
    expect(banner.y + banner.height).toBeLessThanOrEqual(mapBox.y + 1);
    for (const d of NORTH) {
      const box = (await pin(page, d.id).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(banner.y + banner.height);
    }
    await pin(page, NORTH[NORTH.length - 1].id).tap();
    await expect(editing(page)).toContainText("3 stops");
    await expect(page.getByTestId("assigned-count")).toHaveText("3");
    await editing(page).getByRole("button", { name: "Undo" }).tap();
    await expect(editing(page)).toContainText("4 stops");
    await editing(page)
      .getByRole("button", { name: "Done", exact: true })
      .tap();
    await expect(editing(page)).toHaveCount(0);

    // Nothing hangs off the side of the screen.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });

  test("the picked bar and the map toolbar don't cover each other", async ({
    page,
  }) => {
    await seed(page);
    await page.goto("/");
    await chooseTool(page, "Tap pins");
    for (const d of NORTH) await pin(page, d.id).dispatchEvent("click");
    const bar = (await picked(page).boundingBox())!;
    const mapBox = (await page.locator(".leaflet-container").boundingBox())!;
    expect(bar.y, "picked bar is below the map").toBeGreaterThanOrEqual(
      mapBox.y + mapBox.height,
    );
    for (const name of ["Done selecting", "Move pins", "Add on map"]) {
      const button = (await page
        .getByRole("button", { name, exact: true })
        .boundingBox())!;
      const overlaps =
        bar.x < button.x + button.width &&
        button.x < bar.x + bar.width &&
        bar.y < button.y + button.height &&
        button.y < bar.y + bar.height;
      expect(overlaps, `picked bar overlaps "${name}"`).toBe(false);
    }
  });
});
