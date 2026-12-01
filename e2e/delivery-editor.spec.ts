import { expect, test } from "./fixtures/test";
import { openMoreTools, suggestGroups } from "./helpers";

test("a delivery is edited in its panel and shown in the table", async ({
  page,
}) => {
  await page.goto("/");
  await openMoreTools(page);
  const table = page.locator("table");
  const firstRow = table.locator("tbody tr").first();
  await firstRow.getByRole("button", { name: "Edit" }).click();

  const editor = page.getByRole("complementary", { name: "Edit delivery" });
  await expect(editor).toBeVisible();
  await editor.getByLabel("Name").fill("Renamed Recipient");
  await editor.getByLabel("Apt / floor / unit").fill("Apt 9C");
  await expect(firstRow).toContainText("Renamed Recipient");
  await expect(firstRow).toContainText("Apt 9C");

  // Docked beside the map, not over it: the map's buttons still take clicks.
  await page
    .getByRole("button", { name: "Select", exact: true })
    .click({ trial: true });

  await page.keyboard.press("Escape");
  await expect(editor).toBeHidden();
});

test("Add delivery opens the new delivery in the panel", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add delivery" }).click();

  const editor = page.getByRole("complementary", { name: "Edit delivery" });
  await expect(editor.getByLabel("Name")).toBeFocused();
  await expect(editor.getByLabel("Name")).toHaveValue("");
  await editor.getByRole("button", { name: "Done" }).click();
  await expect(editor).toBeHidden();
});

test("a pin's popup opens its delivery in the panel", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);

  await page
    .locator(".leaflet-marker-icon")
    .filter({ hasText: /^\d+$/ })
    .first()
    // Enter, not a click: a neighbouring pin can overlap this one.
    .press("Enter");
  const popup = page.locator(".leaflet-popup");
  const recipient = (
    await popup.locator(".text-sm > div").first().innerText()
  ).trim();
  await popup.getByRole("button", { name: "Edit details" }).click();

  const editor = page.getByRole("complementary", { name: "Edit delivery" });
  await expect(editor.getByLabel("Name")).toHaveValue(recipient);
});
