import { expect, test } from "@playwright/test";
import { suggestGroups } from "./helpers";
import { buildRouteSheet, buildRouteSheets } from "../lib/route-sheet";
import {
  DEFAULT_SHARE_OPTIONS,
  escapeHtml,
  navigationLinks,
  routeFileName,
  routeSheetToHtml,
  routeSheetToText,
} from "../lib/share-route";
import { PANTRY } from "../lib/types";
import {
  fakeDelivery,
  fakeRoute,
  seedPlan,
  THREE_GROUPS,
} from "./fixtures/route-plan";

const createdAt = new Date(2026, 10, 29, 9, 5);
const walkerA = buildRouteSheets(THREE_GROUPS.routes, PANTRY, "walk-a")[0];

test.describe("share data", () => {
  test("navigation links use the address and travel mode", () => {
    const stop = walkerA.stops[0];
    const walk = navigationLinks(stop, "walk");
    expect(walk.google).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=11%20Example%20Ave%2C%20Astoria%2C%20NY%2011103&travelmode=walking",
    );
    expect(walk.apple).toBe(
      "https://maps.apple.com/?daddr=11%20Example%20Ave%2C%20Astoria%2C%20NY%2011103&dirflg=w",
    );
    expect(navigationLinks(stop, "bike").google).toContain(
      "travelmode=bicycling",
    );
    expect(navigationLinks(stop, "cart").google).toContain(
      "travelmode=walking",
    );
    expect(navigationLinks(stop, "car").google).toContain("travelmode=driving");
    expect(navigationLinks(stop, "car").apple).toContain("&dirflg=d");
    const noAddress = buildRouteSheet(
      fakeRoute("r", "R", [fakeDelivery(1, { address: "" })]),
      PANTRY,
    ).stops[0];
    expect(navigationLinks(noAddress, "walk").google).toContain(
      `destination=${encodeURIComponent(`${noAddress.latitude},${noAddress.longitude}`)}`,
    );
  });

  test("text leaves out phones and notes unless asked", () => {
    const text = routeSheetToText(walkerA, DEFAULT_SHARE_OPTIONS, createdAt);
    expect(text).toContain("Walker A (Walk · 3 stops · 3 bags");
    expect(text).toContain("1. 11 Example Ave, Astoria, NY 11103, Apt 2F");
    expect(text).toContain("Instructions: Ring twice");
    expect(text).toContain("Snapshot from");
    expect(text).toContain("won't update");
    expect(text).toContain("Directions: https://www.google.com/maps/dir/");
    expect(text).not.toContain("555-");
    expect(text).not.toContain("Leave with neighbor");
    // Only this group.
    expect(text).not.toContain("Test Person 4");

    const full = routeSheetToText(
      walkerA,
      { includePhones: true, includeNotes: true },
      createdAt,
    );
    expect(full).toContain("555-010-0001 · Text");
    expect(full).toContain("Note: Leave with neighbor in 2R");
  });

  test("the file is escaped and can't load anything", () => {
    const sheet = buildRouteSheet(
      fakeRoute("r", "<b>R</b>", [
        fakeDelivery(1, { deliveryInstructions: '<img src="x">' }),
      ]),
      PANTRY,
    );
    const html = routeSheetToHtml(sheet, DEFAULT_SHARE_OPTIONS, createdAt);
    expect(html).not.toContain('<img src="x">');
    expect(html).toContain(escapeHtml('<img src="x">'));
    expect(html).toContain("<h1>&lt;b&gt;R&lt;/b&gt;</h1>");
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script/i);
    expect(routeFileName(walkerA, createdAt)).toBe(
      "walker-a-route-2026-11-29.html",
    );
  });
});

test("organizer previews one route; the URL carries only its id", async ({
  page,
}) => {
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/share");
  await expect(
    page.getByRole("button", { name: "Copy as text" }),
  ).toBeDisabled();

  await page.getByLabel("Route").selectOption({ label: "Walker A (3 stops)" });
  await expect(page).toHaveURL(/\/share\?route=walk-a$/);

  const preview = page.getByRole("article", { name: "Walker A route preview" });
  await expect(preview.getByRole("listitem")).toHaveCount(3);
  await expect(preview).toContainText("Snapshot from");
  await expect(preview).toContainText("Ring twice");
  await expect(preview).not.toContainText("555-");
  await expect(preview).not.toContainText("Test Person 4");
  await expect(
    preview.getByRole("link", { name: "Google Maps" }).first(),
  ).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=11/);

  await page.getByLabel("Phone numbers").check();
  await expect(
    preview.getByRole("link", { name: "555-010-0001" }),
  ).toHaveAttribute("href", "tel:5550100001");
});

test("copy as text puts this route on the clipboard", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/share?route=walk-b");
  await page.getByRole("button", { name: "Copy as text" }).click();
  await expect(page.getByRole("status")).toContainText("Copied");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Walker B (Walk · 2 stops · 2 bags");
  expect(text).not.toContain("Walker A");
});

test("save route file downloads a readable phone page", async ({
  page,
}, testInfo) => {
  await seedPlan(page, THREE_GROUPS);
  await page.goto("/share?route=bike-c");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save route file" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(
    /^biker-c-route-\d{4}-\d\d-\d\d\.html$/,
  );

  // Open the file the way a volunteer would, on a phone-sized screen.
  await page.setViewportSize({ width: 390, height: 844 });
  const saved = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(saved);
  await page.goto(`file://${saved}`);
  await expect(page.getByRole("heading", { name: "Biker C" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText(/Snapshot from/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Google Maps" }).first(),
  ).toHaveAttribute("href", /travelmode=bicycling/);
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflows).toBe(false);
});

test("the planner's Share button opens the share page", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  await page.getByRole("link", { name: "Share", exact: true }).click();
  await expect(page).toHaveURL(/\/share$/);
  await expect(page.getByLabel("Route")).toBeVisible();
});
