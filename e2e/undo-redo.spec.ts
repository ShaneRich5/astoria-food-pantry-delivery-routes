import { expect, test } from "@playwright/test";

test("removing a delivery can be undone and redone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();

  const heading = page.getByRole("heading", { name: /^Deliveries \(\d+\)$/ });
  const countOf = async () =>
    Number((await heading.innerText()).match(/\d+/)?.[0]);
  const before = await countOf();

  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(heading).toHaveText(`Deliveries (${before - 1})`);
  await expect(page.getByText(/Undo brings it back/)).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(heading).toHaveText(`Deliveries (${before})`);

  await page.getByRole("button", { name: "Redo" }).click();
  await expect(heading).toHaveText(`Deliveries (${before - 1})`);

  // The keyboard shortcut works outside text boxes.
  await page.locator("header h1").click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(heading).toHaveText(`Deliveries (${before})`);
});

test("typing a route name undoes as one step", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();

  const nameInput = page.locator("aside input[type=text]").first();
  const original = await nameInput.inputValue();
  await nameInput.fill("");
  await nameInput.pressSequentially("Tuesday");
  await expect(nameInput).toHaveValue("Tuesday");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(nameInput).toHaveValue(original);
});
