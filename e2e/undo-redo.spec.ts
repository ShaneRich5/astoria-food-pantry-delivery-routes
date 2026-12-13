import { expect, test } from "./fixtures/test";
import { openMoreTools, suggestGroups, totalDeliveries } from "./helpers";

test("removing a delivery can be undone and redone", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);

  const heading = page.getByTestId("total-count");
  const before = await totalDeliveries(page);

  await openMoreTools(page);
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(heading).toHaveText(`${before - 1}`);
  await expect(page.getByText(/Undo brings it back/)).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(heading).toHaveText(`${before}`);

  await page.getByRole("button", { name: "Redo" }).click();
  await expect(heading).toHaveText(`${before - 1}`);

  // The keyboard shortcut works outside text boxes.
  await page.getByRole("heading", { name: "Delivery workspace" }).click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(heading).toHaveText(`${before}`);
});

test("typing a route name undoes as one step", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);

  const nameInput = page.locator("aside input[type=text]").first();
  const original = await nameInput.inputValue();
  await nameInput.fill("");
  await nameInput.pressSequentially("Tuesday");
  await expect(nameInput).toHaveValue("Tuesday");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(nameInput).toHaveValue(original);
});
