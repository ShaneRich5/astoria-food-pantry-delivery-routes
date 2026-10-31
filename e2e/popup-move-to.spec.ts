import { expect, test } from "@playwright/test";

test("a pin's popup moves it to another route", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();

  // A stop pin (numbered), not the pantry.
  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasText: /^\d+$/ })
    .first()
    .click();
  const popup = page.locator(".leaflet-popup");
  const recipient = (
    await popup.locator(".text-sm > div").first().innerText()
  ).trim();

  await popup.getByLabel("Move to").selectOption("Unassigned");
  await expect(
    page.getByText(`Moved ${recipient} to Unassigned.`),
  ).toBeVisible();

  // It's now an unassigned (unnumbered) pin; its popup offers the routes.
  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasNotText: /\d/ })
    .filter({ hasNot: page.locator("svg") })
    .first()
    .click();
  await expect(
    page.locator(".leaflet-popup").getByLabel("Move to"),
  ).toHaveValue("unassigned");
});
