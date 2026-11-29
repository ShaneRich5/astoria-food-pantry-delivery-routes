import { expect, test } from "@playwright/test";
import { suggestGroups } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
});

test("each grouping method is explained and can suggest groups", async ({
  page,
}) => {
  await page.getByText("How it groups (optional)").click();
  for (const label of [
    "Nearest neighbors",
    "Balanced clusters",
    "Pie slices from the pantry",
  ]) {
    const option = page.getByRole("radio", { name: label });
    await expect(option).toBeVisible();
    await option.check();
    await expect(option).toBeChecked();
  }
  // The description sits under the label, not behind a tooltip.
  await expect(page.getByText(/like slicing a pie/i)).toBeVisible();

  await page.getByRole("button", { name: "Suggest groups" }).click();
  // Everyone already has a group, so there's nothing left to suggest.
  await expect(page.getByRole("status")).toHaveText(
    /^Everyone is already in a group/,
  );
});

test("dragging a stop below its neighbor reorders the route", async ({
  page,
}) => {
  // The first group with two or more stops, opened.
  const card = page
    .locator("[data-route-id]")
    .filter({ hasText: /Walking · ([2-9]|\d\d) stops/ })
    .first();
  await card.locator("div").first().click();
  const rows = card.locator("li[data-delivery-id]");
  const names = () =>
    rows.locator("div.min-w-0 > div.font-medium").allTextContents();

  const before = await names();
  expect(before.length).toBeGreaterThan(1);

  // Dropping on the lower half of the second row means "after it".
  const second = rows.nth(1);
  const box = await second.boundingBox();
  await rows
    .nth(0)
    .dragTo(second, { targetPosition: { x: 40, y: (box?.height ?? 20) - 2 } });

  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
});

test("clicking a pin brings its row into view and highlights it", async ({
  page,
}) => {
  const markers = page.locator(".leaflet-marker-icon");
  // The last pin belongs to a row far down the sidebar.
  await markers.last().click({ force: true });

  const highlighted = page.locator("li[data-delivery-id].bg-yellow-100");
  await expect(highlighted).toHaveCount(1);
  await expect(highlighted).toBeInViewport();
});
