import { expect, test } from "@playwright/test";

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

  await page.getByRole("button", { name: "Look up" }).first().click();
  await expect(
    page.getByText("Moved the pin to 1 Test St, Astoria, NY 11105."),
  ).toBeVisible();
  await expect(page.getByTitle("Latitude").first()).toHaveValue("40.7701");
  await expect(page.getByTitle("Longitude").first()).toHaveValue("-73.9201");
});

test("an address that isn't found leaves the pin alone", async ({ page }) => {
  await page.route("**/api/geocode?*", (route) =>
    route.fulfill({ json: { status: "not_found" } }),
  );
  await page.goto("/");
  const latitude = page.getByTitle("Latitude").first();
  const before = await latitude.inputValue();

  await page.getByRole("button", { name: "Look up" }).first().click();
  await expect(page.getByText(/near the pantry/)).toBeVisible();
  await expect(latitude).toHaveValue(before);
});
