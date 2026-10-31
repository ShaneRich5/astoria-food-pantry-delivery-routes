import { expect, test } from "@playwright/test";

test("Move pins on the map turns pin dragging on and off", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Move pins" });
  const setting = page.getByRole("checkbox", {
    name: "Drag deliveries on map",
  });
  await expect(setting).not.toBeChecked();

  await toggle.click();
  await expect(page.getByText("Drag markers to move deliveries")).toBeVisible();
  await expect(setting).toBeChecked();

  await page.getByRole("button", { name: "Done moving" }).click();
  await expect(page.getByText("Drag markers to move deliveries")).toBeHidden();
  await expect(setting).not.toBeChecked();
});

test("Add pins on the map adds a delivery where you click", async ({
  page,
}) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { name: /^Deliveries \(\d+\)$/ });
  const before = Number((await heading.innerText()).match(/\d+/)?.[0]);

  await page.getByRole("button", { name: "Add pins" }).click();
  await expect(page.getByText("Click map to add a delivery")).toBeVisible();
  // Bottom-right of the map, clear of the pins around the pantry.
  const map = page.locator(".leaflet-container");
  const box = (await map.boundingBox())!;
  await map.click({
    position: { x: box.width - 60, y: box.height - 60 },
  });
  await expect(heading).toHaveText(`Deliveries (${before + 1})`);

  await page.getByRole("button", { name: "Done adding" }).click();
  await expect(page.getByText("Click map to add a delivery")).toBeHidden();
});
