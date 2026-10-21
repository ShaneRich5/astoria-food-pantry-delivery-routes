import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();
});

test("a delivery can be deleted from its pin's popup", async ({ page }) => {
  const pins = page.locator(".leaflet-marker-icon");
  const before = await pins.count();

  // A stop pin (numbered), not the pantry.
  await pins.filter({ hasText: /^\d+$/ }).first().click();
  const popup = page.locator(".leaflet-popup");
  // The popup's first line under the title is the recipient's name.
  const recipient = (
    await popup.locator(".text-sm > div").first().innerText()
  ).trim();
  const deleteButton = popup.getByRole("button", { name: "Delete delivery" });

  // Cancelling the confirmation keeps it.
  page.once("dialog", (dialog) => dialog.dismiss());
  await deleteButton.click();
  await expect(pins).toHaveCount(before);

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain(recipient);
    void dialog.accept();
  });
  await deleteButton.click();
  await expect(pins).toHaveCount(before - 1);
  await expect(
    page.locator("aside").getByText(recipient, { exact: true }),
  ).toHaveCount(0);
});
