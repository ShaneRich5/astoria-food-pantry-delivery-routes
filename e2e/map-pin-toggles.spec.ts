import { expect, test } from "@playwright/test";
import { openMoreTools, totalDeliveries } from "./helpers";

test("Move pins on the map turns pin dragging on and off", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Move pins" });
  await openMoreTools(page);
  const setting = page.getByRole("checkbox", {
    name: "Drag deliveries on map",
  });
  await expect(setting).not.toBeChecked();

  await toggle.click();
  await expect(
    page.getByText("Drag pins to where deliveries really are"),
  ).toBeVisible();
  await expect(setting).toBeChecked();

  await page.getByRole("button", { name: "Done moving" }).click();
  await expect(
    page.getByText("Drag pins to where deliveries really are"),
  ).toBeHidden();
  await expect(setting).not.toBeChecked();
});

test("Add pins on the map adds a delivery where you click", async ({
  page,
}) => {
  await page.goto("/");
  const before = await totalDeliveries(page);

  await page.getByRole("button", { name: "Add on map" }).click();
  await expect(
    page.getByText("Tap the map to add a delivery there"),
  ).toBeVisible();
  // Bottom-right of the map, clear of the pins around the pantry.
  const map = page.locator(".leaflet-container");
  const box = (await map.boundingBox())!;
  await map.click({
    position: { x: box.width - 60, y: box.height - 60 },
  });
  await expect(page.getByTestId("total-count")).toHaveText(`${before + 1}`);
  // The new delivery opens for its details; close it to get back.
  await page.getByRole("button", { name: "Done", exact: true }).click();

  await page.getByRole("button", { name: "Done adding" }).click();
  await expect(
    page.getByText("Tap the map to add a delivery there"),
  ).toBeHidden();
});
