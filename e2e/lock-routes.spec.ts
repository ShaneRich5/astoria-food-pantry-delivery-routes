import { expect, test } from "@playwright/test";
import { openFirstGroup, suggestGroups } from "./helpers";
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
  await suggestGroups(page);

  // The first group, its name and its stops.
  const firstCard = await openFirstGroup(page);
  const id = await firstCard.getAttribute("data-route-id");
  const name = await firstCard.locator("input[type=text]").inputValue();
  const stops = await firstCard.locator("li[data-delivery-id]").allInnerTexts();
  await firstCard.getByRole("button", { name: "Lock", exact: true }).click();

  const lockedCard = page.locator(`[data-route-id="${id}"]`);
  await expect(
    lockedCard.getByRole("button", { name: "Locked", exact: true }),
  ).toBeVisible();

  // Switch grouping so an unlocked plan would likely come out differently.
  await page.getByText("How it groups (optional)").click();
  await page.getByRole("radio", { name: "Pie slices from the pantry" }).check();
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("1 locked group stay");
    void dialog.accept();
  });
  await page.getByRole("button", { name: "Suggest groups" }).click();
  await expect(page.getByText(/kept 1 locked/)).toBeVisible();

  await expect(lockedCard).toHaveCount(1);
  if (!(await lockedCard.locator("li[data-delivery-id]").count())) {
    await lockedCard.locator("div").first().click();
  }
  await expect(lockedCard.locator("input[type=text]")).toHaveValue(name);
  expect(
    await lockedCard.locator("li[data-delivery-id]").allInnerTexts(),
  ).toEqual(stops);
});
