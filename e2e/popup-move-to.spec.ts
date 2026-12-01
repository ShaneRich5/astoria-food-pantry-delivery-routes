import { expect, test } from "./fixtures/test";
import { suggestGroups } from "./helpers";

test("a pin's popup moves it to another route", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);

  // A stop pin (numbered), not the pantry. Pins are keyboard buttons;
  // Enter opens the one we mean even when a neighbouring pin overlaps it.
  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasText: /^\d+$/ })
    .first()
    .press("Enter");
  const popup = page.locator(".leaflet-popup");
  const recipient = (
    await popup.locator(".text-sm > div").first().innerText()
  ).trim();

  await popup.getByLabel("Move to").selectOption("Not in a group");
  await expect(
    page.getByText(`Moved ${recipient} to Not in a group.`),
  ).toBeVisible();

  // It's now an unassigned (unnumbered) pin; its popup offers the routes.
  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasNotText: /\d/ })
    .filter({ hasNot: page.locator("svg") })
    .first()
    .press("Enter");
  await expect(
    page.locator(".leaflet-popup").getByLabel("Move to"),
  ).toHaveValue("unassigned");
});
