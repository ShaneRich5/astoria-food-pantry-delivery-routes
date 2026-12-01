import path from "node:path";
import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  EAST,
  FAR,
  IMPORT_CSV,
  NORTH,
  STORAGE_KEY,
  ungroupedPlan,
} from "../fixtures/review-plan";

/**
 * Walks the organizer workflow (import → select → group → tap-edit → undo
 * → distance rings → print → share) in the old design and in this one,
 * with the same fictional data, and saves a screenshot at each step to
 * docs/redesign-review/screenshots/<desktop|mobile>/<step>-<before|after>.png.
 */

const BEFORE_URL = process.env.BEFORE_URL ?? "http://localhost:3001";
const AFTER_URL = process.env.AFTER_URL ?? "http://localhost:3000";
const OUT = path.join(__dirname, "../../docs/redesign-review/screenshots");

// A blank, light map tile: the street tiles come from the internet, which
// the capture machine may not reach, and a fixed tile keeps both versions'
// screenshots alike from run to run.
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP4+fMnAAXcAuxiXcUMAAAAAElFTkSuQmCC",
  "base64",
);

async function prepare(context: BrowserContext, page: Page) {
  // Same date on every run, for the printed and shared "as of" lines.
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00"));
  await context.route(/tile\.openstreetmap\.org/, (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  // Same data on both sides, whatever the machine has: no local data file,
  // no API keys.
  await context.route("**/api/local-deliveries", (route) =>
    route.fulfill({ status: 204 }),
  );
  await context.route("**/api/route-geometry", (route) =>
    route.fulfill({
      status: 502,
      json: { error: "ORS_API_KEY is not configured" },
    }),
  );
  await context.route("**/api/static-map", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "GEOAPIFY_API_KEY is not configured" },
    }),
  );
  await context.addInitScript(
    ({ key, plan }) => {
      // Seed once; later navigations read what the planner saved.
      if (!window.localStorage.getItem("review-seeded")) {
        window.localStorage.setItem("review-seeded", "1");
        window.localStorage.setItem(key, JSON.stringify(plan));
      }
      // The Next.js dev-tools badge isn't part of either design.
      const hide = () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(style);
      };
      if (document.head) hide();
      else document.addEventListener("DOMContentLoaded", hide);
    },
    { key: STORAGE_KEY, plan: ungroupedPlan() },
  );
}

function shooter(page: Page, version: "before" | "after", project: string) {
  return async (step: string, opts: { fullPage?: boolean } = {}) => {
    // Let the map finish panning/zooming and popups open. Park the mouse so
    // no hover label covers the map.
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await page.screenshot({
      path: path.join(OUT, project, `${step}-${version}.png`),
      fullPage: opts.fullPage ?? false,
      animations: "disabled",
    });
  };
}

function csvFile() {
  return {
    name: "new-deliveries.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(IMPORT_CSV),
  };
}

/** Brings an element into view without the map stealing the scroll. */
async function show(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
}

test("before: backup/pre-map-first-redesign", async ({
  context,
  page,
}, info) => {
  await prepare(context, page);
  const shot = shooter(page, "before", info.project.name);
  const base = BEFORE_URL;

  // 1. First load.
  await page.goto(base);
  await expect(page.getByText("Loading deliveries…")).toHaveCount(0);
  await expect(page.locator(".leaflet-marker-icon").nth(5)).toBeVisible();
  await shot("01-first-load");

  // 2. Import three more deliveries from a CSV file.
  await page.getByLabel("CSV file to import").setInputFiles(csvFile());
  await expect(page.getByText("Lia Imported").first()).toBeVisible();
  await shot("02-import");

  // 3. Select four deliveries. The old design picks them with list
  // checkboxes (or a Shift+drag rectangle on the map).
  for (const delivery of NORTH) {
    await page.getByLabel(`Select ${delivery.recipientName}`).check();
  }
  await show(page.getByText("4 selected"));
  await shot("03-select");

  // 4. Make them a group: "Move to: New walk group".
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.getByText(/Routes \(1\)/)).toBeVisible();
  // And a second, bicycle group for the far deliveries.
  for (const delivery of FAR) {
    await page.getByLabel(`Select ${delivery.recipientName}`).check();
  }
  await page
    .locator("select")
    .filter({ hasText: "New bike group" })
    .selectOption({
      label: "New bike group",
    });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.getByText(/Routes \(2\)/)).toBeVisible();
  await show(page.getByText(/Routes \(2\)/));
  await shot("04-group-created");

  // 5. Tap-edit: "+ Add from map" on the first group, then click a pin.
  const target = await findOldPin(page, EAST[0].recipientName);
  await page.getByRole("button", { name: "+ Add from map" }).first().click();
  await page.locator(".leaflet-marker-icon").nth(target).dispatchEvent("click");
  await expect(page.getByText("5 stops").first()).toBeVisible();
  await show(page.locator(".leaflet-container"));
  await shot("05-tap-edit");
  await page.getByRole("button", { name: "Done adding" }).first().click();

  // 6. Undo the tap.
  await page.getByRole("button", { name: "Undo" }).click();
  await show(page.getByRole("button", { name: "Undo" }));
  await shot("06-undo");

  // 7. Distance rings: the bike ring is a checkbox in Settings.
  await page.getByLabel("Show bike radius on map").check();
  await show(page.locator(".leaflet-container"));
  await shot("07-rings");

  // 8. Print preview.
  await page.goto(`${base}/print`);
  await page.waitForLoadState("networkidle");
  await shot("08-print");

  // 9. Share: the old design has no share view.
  await page.goto(`${base}/share`);
  await shot("09-share");
});

/** The old pins carry no id: open each pin's popup until the name
 * matches, and return its position among the pins. */
async function findOldPin(page: Page, name: string): Promise<number> {
  const pins = page.locator(".leaflet-marker-icon");
  const count = await pins.count();
  for (let i = 0; i < count; i++) {
    await pins.nth(i).dispatchEvent("click");
    const found = await page
      .locator(".leaflet-popup-content", { hasText: name })
      .count();
    await page.keyboard.press("Escape");
    if (found) return i;
  }
  throw new Error(`No pin for ${name}`);
}

test("after: this branch", async ({ context, page }, info) => {
  await prepare(context, page);
  const shot = shooter(page, "after", info.project.name);
  const base = AFTER_URL;
  const pin = (id: string) =>
    page.locator(".leaflet-marker-icon", {
      has: page.locator(`[data-delivery-id="${id}"]`),
    });

  // 1. First load.
  await page.goto(base);
  await expect(page.getByTestId("total-count")).toHaveText("11");
  await shot("01-first-load");

  // 2. Import: "More tools" → "Add from CSV".
  await page.locator("summary", { hasText: "More tools" }).click();
  await page.getByLabel("CSV file to import").setInputFiles(csvFile());
  await expect(page.getByTestId("total-count")).toHaveText("14");
  await show(page.locator("summary", { hasText: "More tools" }));
  await shot("02-import");
  await page.locator("summary", { hasText: "More tools" }).click();

  // 3. Select: "Select" → "Tap pins", then tap four pins.
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("menuitem", { name: "Tap pins" }).click();
  for (const delivery of NORTH) await pin(delivery.id).dispatchEvent("click");
  const picked = page.getByRole("region", { name: "Picked deliveries" });
  await expect(picked).toContainText("4 deliveries picked");
  await shot("03-select");

  // 4. Create group from the picked pins, then a bicycle group the other
  // way round: "Create group" first, then tap its pins.
  await picked.getByRole("button", { name: "Create group" }).click();
  const dialog = page.getByRole("dialog", { name: "Create group" });
  await expect(dialog).toBeVisible();
  await shot("04a-create-group-dialog");
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(page.locator("[data-route-id]")).toHaveCount(1);

  await page.getByRole("button", { name: "Create group" }).first().click();
  await dialog.getByText("Bicycle", { exact: true }).click();
  await dialog.getByRole("button", { name: "Create group" }).click();
  for (const delivery of FAR) await pin(delivery.id).dispatchEvent("click");
  await expect(page.getByTestId("assigned-count")).toHaveText("6");
  await page
    .getByRole("region", { name: /^Editing / })
    .getByRole("button", { name: "Done", exact: true })
    .click();
  await shot("04-group-created");

  // 5. Tap-edit: "Edit pins" on the walking group, tap one more pin.
  const walker = page.locator("[data-route-id]").first();
  await walker.locator("div").first().click();
  await walker.getByRole("button", { name: "Edit pins" }).click();
  await pin(EAST[0].id).dispatchEvent("click");
  await expect(walker).toContainText("5 stops");
  await shot("05-tap-edit");

  // 6. Undo the tap, from the editing banner.
  await page
    .getByRole("region", { name: /^Editing / })
    .getByRole("button", { name: "Undo" })
    .click();
  await expect(walker).toContainText("4 stops");
  await shot("06-undo");
  await page
    .getByRole("region", { name: /^Editing / })
    .getByRole("button", { name: "Done", exact: true })
    .click();

  // 7. Distance rings: open the map's ring panel.
  await page.getByRole("button", { name: /Distance rings/ }).click();
  await shot("07-rings");

  // 8. Print preview.
  await page.goto(`${base}/print/routes`);
  await page.waitForLoadState("networkidle");
  await shot("08-print");

  // 9. Share view, with the walking group picked.
  await page.goto(`${base}/share`);
  await page.getByRole("combobox", { name: "Route" }).selectOption({
    label: "Walker 1 (4 stops)",
  });
  await expect(page.getByText("Ada Sample").first()).toBeVisible();
  await shot("09-share");
});
