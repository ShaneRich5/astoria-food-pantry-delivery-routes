import { expect, test } from "./fixtures/test";
import { openMoreTools } from "./helpers";

test("Look up moves a delivery's pin to its address", async ({ page }) => {
  // Stand in for Geoapify, so the test needs no key and no network.
  await page.route("**/api/geocode?*", (route) =>
    route.fulfill({
      json: {
        status: "found",
        latitude: 40.7701,
        longitude: -73.9201,
        precise: true,
        matched: "1 Test St, Astoria, NY 11105",
      },
    }),
  );
  await page.goto("/");
  await openMoreTools(page);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  const editor = page.getByRole("complementary", { name: "Edit delivery" });

  await editor.getByRole("button", { name: "Look up" }).click();
  await expect(
    editor.getByText("Moved the pin to 1 Test St, Astoria, NY 11105."),
  ).toBeVisible();
  await expect(editor.getByLabel("Latitude")).toHaveValue("40.7701");
  await expect(editor.getByLabel("Longitude")).toHaveValue("-73.9201");
});

test("an address that isn't found leaves the pin alone", async ({ page }) => {
  await page.route("**/api/geocode?*", (route) =>
    route.fulfill({ json: { status: "not_found" } }),
  );
  await page.goto("/");
  await openMoreTools(page);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  const editor = page.getByRole("complementary", { name: "Edit delivery" });
  const latitude = editor.getByLabel("Latitude");
  const before = await latitude.inputValue();

  await editor.getByRole("button", { name: "Look up" }).click();
  await expect(editor.getByText(/near the pantry/)).toBeVisible();
  await expect(latitude).toHaveValue(before);
});
