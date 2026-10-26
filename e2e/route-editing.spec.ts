import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();
});

test("each grouping method is explained and can generate routes", async ({
  page,
}) => {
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

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /recompute routes/i }).click();
  await expect(page.getByText(/recomputed \d+ routes/i)).toBeVisible();
});

test("dragging a stop below its neighbor reorders the route", async ({
  page,
}) => {
  const card = page
    .locator("div.rounded-lg.border", {
      has: page.locator("li[data-delivery-id]:nth-child(2)"),
    })
    .first();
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
