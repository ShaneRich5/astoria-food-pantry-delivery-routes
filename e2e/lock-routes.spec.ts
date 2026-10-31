import { expect, test } from "@playwright/test";
import { withLockedRoutes } from "../lib/routeEdits";
import type { Route } from "../lib/types";

function route(id: string, name: string, color: string): Route {
  return { id, name, type: "walk", color, stops: [] };
}

test("generated routes don't reuse a locked route's id, name or color", () => {
  const locked = [{ ...route("walk-0", "Walker 1", "#2563eb"), locked: true }];
  const generated = [
    route("walk-0", "Walker 1", "#2563eb"),
    route("walk-1", "Walker 2", "#16a34a"),
  ];
  const result = withLockedRoutes(locked, generated);

  expect(result[0]).toBe(locked[0]);
  expect(new Set(result.map((r) => r.id)).size).toBe(3);
  expect(result.map((r) => r.name)).toEqual([
    "Walker 1",
    "Walker 2",
    "Walker 3",
  ]);
  expect(result.slice(1).map((r) => r.color)).not.toContain("#2563eb");
});

test("Recompute keeps a locked route's stops in place", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();

  // The first route card, its name and its stops.
  const firstCard = page
    .locator("aside div.rounded-lg")
    .filter({ has: page.getByRole("button", { name: "Lock", exact: true }) })
    .first();
  const name = await firstCard.locator("input[type=text]").inputValue();
  const stops = await firstCard.locator("li[data-delivery-id]").allInnerTexts();
  await firstCard.getByRole("button", { name: "Lock", exact: true }).click();

  const lockedCard = page
    .locator("aside div.rounded-lg")
    .filter({ has: page.getByRole("button", { name: "Locked", exact: true }) });
  await expect(lockedCard).toHaveCount(1);

  // Switch grouping so an unlocked plan would likely come out differently.
  await page.getByRole("radio", { name: "Pie slices from the pantry" }).check();
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("1 locked route stay");
    void dialog.accept();
  });
  await page.getByRole("button", { name: /recompute routes/i }).click();
  await expect(page.getByText(/kept 1 locked/)).toBeVisible();

  await expect(lockedCard).toHaveCount(1);
  await expect(lockedCard.locator("input[type=text]")).toHaveValue(name);
  expect(
    await lockedCard.locator("li[data-delivery-id]").allInnerTexts(),
  ).toEqual(stops);
});
