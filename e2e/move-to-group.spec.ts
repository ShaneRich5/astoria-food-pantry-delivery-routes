import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();
});

test("a pin can be moved to another group from its popup", async ({ page }) => {
  // Numbered pins are stops on a route; unassigned pins have no number.
  const stopPins = page
    .locator(".leaflet-marker-icon")
    .filter({ hasText: /^\d+$/ });
  const before = await stopPins.count();

  await stopPins.first().click({ force: true });
  const popup = page.locator(".leaflet-popup");
  await popup.getByLabel("Move to group").selectOption("unassigned");

  await expect(stopPins).toHaveCount(before - 1);
});
