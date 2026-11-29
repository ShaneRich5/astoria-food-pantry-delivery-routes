import { expect, type Dialog, type Page } from "@playwright/test";

/** Opens the folded-away "More tools" section of the side panel. */
export async function openMoreTools(page: Page) {
  const details = page.locator("details", {
    has: page.locator("summary", { hasText: "More tools" }),
  });
  if (!(await details.evaluate((d: HTMLDetailsElement) => d.open))) {
    await details.locator("summary").first().click();
  }
}

/** Fills the plan with groups using the optional "Suggest groups" tool,
 * the quickest way to get a realistic plan to test against. */
export async function suggestGroups(page: Page) {
  await openMoreTools(page);
  // Only asks to confirm when there are groups to replace.
  const accept = (dialog: Dialog) => void dialog.accept();
  page.on("dialog", accept);
  await page.getByRole("button", { name: "Suggest groups" }).click();
  await expect(page.getByText(/^Suggested \d+ new groups?/)).toBeVisible();
  page.off("dialog", accept);
}

/** Opens the first group card in the side panel. */
export async function openFirstGroup(page: Page) {
  const card = page.locator("[data-route-id]").first();
  await card.locator("div").first().click();
  await expect(card).toHaveClass(/ring-/);
  return card;
}

export async function totalDeliveries(page: Page): Promise<number> {
  return Number(await page.getByTestId("total-count").innerText());
}
