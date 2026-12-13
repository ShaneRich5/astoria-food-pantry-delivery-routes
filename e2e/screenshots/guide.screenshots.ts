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
 * Screenshots for the public user guide (/guide), saved to public/guide/.
 * Every name, address and phone number comes from the fictional review
 * data set, in a fresh browser context: never capture a real plan.
 *
 * Not part of the normal e2e run. Start the planner (`npm run dev`), then:
 *
 *   npx playwright test -c e2e/screenshots/playwright.config.ts guide --project desktop
 *
 * Re-run it whenever a screen the guide shows changes, and check the guide's
 * wording against the new screenshots in the same PR.
 */

const BASE_URL = process.env.AFTER_URL ?? "http://localhost:3000";
const OUT = path.join(__dirname, "../../public/guide");

// Keep automated captures off the community tile servers. These simplified
// streets line up at tile edges and keep the pins easy to see at guide size.
function exampleTile(url: string) {
  const [, x, y] = new URL(url).pathname.match(/\/(\d+)\/(\d+)\.png$/)!;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="${(Number(x) % 4) * 256} ${(Number(y) % 4) * 256} 256 256">
    <defs>
      <pattern id="blocks" width="128" height="64" patternUnits="userSpaceOnUse">
        <rect width="128" height="64" fill="#eeeae5"/>
        <path d="M4 0V64M0 4H128" stroke="white" stroke-width="7"/>
      </pattern>
      <pattern id="streets" width="512" height="512" patternTransform="matrix(.8 -.4 .4 .8 0 0)" patternUnits="userSpaceOnUse">
        <rect width="512" height="512" fill="url(#blocks)"/>
        <path d="M264 136h120v120H264z" fill="#c8e4c0"/>
        <path d="M132 0V512M0 388H512" stroke="#ffefbe" stroke-width="8"/>
      </pattern>
    </defs>
    <rect width="1024" height="1024" fill="url(#streets)"/>
  </svg>`;
}

// Captured at 2x so text stays sharp; the guide shows them at half size.
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

async function prepare(context: BrowserContext) {
  await context.route(/tile\.openstreetmap\.org/, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: exampleTile(route.request().url()),
    }),
  );
  // No local data file and no API keys, whatever this machine has.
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
      if (!window.localStorage.getItem("guide-seeded")) {
        window.localStorage.setItem("guide-seeded", "1");
        window.localStorage.setItem(key, JSON.stringify(plan));
      }
      // The Next.js dev-tools badge isn't part of the planner.
      const hide = () => {
        const style = document.createElement("style");
        // Pin labels and details opened by the scripted taps would cover
        // the pins the screenshot is about.
        style.textContent =
          "nextjs-portal,.leaflet-popup,.leaflet-tooltip{display:none!important}";
        document.head.appendChild(style);
      };
      if (document.head) hide();
      else document.addEventListener("DOMContentLoaded", hide);
    },
    { key: STORAGE_KEY, plan: ungroupedPlan() },
  );
}

async function settle(page: Page) {
  // Let the map finish panning and park the mouse so no hover label shows.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(600);
}

async function shoot(page: Page, name: string, target?: Locator) {
  await settle(page);
  const file = path.join(OUT, `${name}.png`);
  if (target) {
    await target.screenshot({ path: file, animations: "disabled" });
  } else {
    await page.screenshot({ path: file, animations: "disabled" });
  }
}

/** Captures the region spanning from the top of `from` to the bottom of
 * `to`, across the full width of `from`. */
async function shootSpan(page: Page, name: string, from: Locator, to: Locator) {
  await settle(page);
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error(`Nothing to capture for ${name}`);
  await page.screenshot({
    path: path.join(OUT, `${name}.png`),
    animations: "disabled",
    clip: {
      x: a.x,
      y: a.y,
      width: a.width,
      height: b.y + b.height - a.y,
    },
  });
}

test("guide screenshots", async ({ context, page }, info) => {
  test.skip(info.project.name !== "desktop", "One size is enough for /guide");
  await prepare(context);
  const pin = (id: string) =>
    page.locator(".leaflet-marker-icon", {
      has: page.locator(`[data-delivery-id="${id}"]`),
    });

  await page.goto(BASE_URL);
  await expect(page.getByTestId("total-count")).toHaveText("11");

  await expect(pin(NORTH[0].id)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(
    page.getByRole("menuitem", { name: "Take a tour" }),
  ).toBeVisible();
  await shoot(page, "planner-overview");
  await page.keyboard.press("Escape");

  // 1. Import: More tools → Import deliveries.
  const moreTools = page.locator("summary", { hasText: "More tools" });
  await moreTools.click();
  const importPanel = page.locator("section", {
    has: page.getByRole("heading", { name: "Import deliveries" }),
  });
  await page.getByLabel("CSV file to import").setInputFiles({
    name: "new-deliveries.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(IMPORT_CSV),
  });
  await expect(page.getByTestId("total-count")).toHaveText("14");
  await page.locator("details.plan-more").evaluate((tools: HTMLElement) => {
    tools.parentElement!.scrollTop = tools.offsetTop;
  });
  await expect(importPanel).toBeInViewport({ ratio: 1 });
  await shootSpan(page, "import-deliveries", moreTools, importPanel);
  await moreTools.click();

  // 2. Zoom in so all four picked pins are distinguishable.
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await settle(page);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  for (const delivery of NORTH) await pin(delivery.id).dispatchEvent("click");
  const picked = page.getByRole("region", { name: "Picked deliveries" });
  await expect(picked).toContainText("4 deliveries picked");
  await shootSpan(page, "select-deliveries", page.locator("main"), picked);

  // 3. Create group: name, travel mode and color.
  await page.getByRole("button", { name: "Create group (4)" }).click();
  const dialog = page.getByRole("dialog", { name: "Create group" });
  await expect(dialog).toBeVisible();
  // The suggested name starts selected, ready to type over.
  await dialog.getByLabel("Name").evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(input.value.length, input.value.length);
    input.blur();
  });
  await shoot(page, "create-group", dialog);
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(page.locator("[data-route-id]")).toHaveCount(1);

  // A second, bicycle group, made the other way round: empty first, then
  // tap its pins in.
  await page.getByRole("button", { name: "Create group" }).first().click();
  await dialog.getByText("Bicycle", { exact: true }).click();
  await dialog.getByRole("button", { name: "Create group" }).click();
  for (const delivery of FAR) await pin(delivery.id).dispatchEvent("click");
  await expect(page.getByTestId("assigned-count")).toHaveText("6");
  const editing = page.getByRole("region", { name: /^Editing / });
  await editing.getByRole("button", { name: "Done", exact: true }).click();

  // 4. Adjust: Edit pins on the walking group, tap one more pin.
  await page.setViewportSize({ width: 1280, height: 1080 });
  const walker = page.locator("[data-route-id]").first();
  await walker.locator("div").first().click();
  await walker.getByRole("button", { name: "Edit pins" }).click();
  await pin(EAST[0].id).dispatchEvent("click");
  await expect(walker).toContainText("5 stops");
  await expect(pin(EAST[0].id)).toBeInViewport();
  await shootSpan(
    page,
    "edit-pins",
    page.locator("main"),
    page.locator(".leaflet-container"),
  );
  await editing.getByRole("button", { name: "Done", exact: true }).click();

  // 5. Review the open group: travel mode, bags and stop order.
  await expect(walker).toHaveClass(/ring-/);
  // Show the full stop list inside the scrollable groups panel.
  await page.setViewportSize({ width: 1280, height: 1280 });
  await walker.scrollIntoViewIfNeeded();
  await shoot(page, "review-group", walker);

  // 6. Share one route.
  // Same date on every run, for the printed and shared "as of" lines.
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00"));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${BASE_URL}/share`);
  await page
    .getByRole("combobox", { name: "Route" })
    .selectOption({ index: 1 });
  await expect(page.getByText("Ada Sample").first()).toBeVisible();
  await shoot(page, "share-route");

  // 7. Print route sheets.
  await page.goto(`${BASE_URL}/print/routes`);
  await page.waitForLoadState("networkidle");
  await shoot(page, "print-routes");
});
