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

test("Suggest groups never changes a group that already exists", async ({
  page,
}) => {
  await page.goto("/");
  await suggestGroups(page);
  const cards = page.locator("[data-route-id]");
  const before = await cards.count();

  // Take one stop out of the first group…
  const firstCard = await openFirstGroup(page);
  const id = await firstCard.getAttribute("data-route-id");
  const stops = await firstCard.locator("li[data-delivery-id]").count();
  const taken = await firstCard
    .locator("li[data-delivery-id]")
    .first()
    .getAttribute("data-delivery-id");
  await page
    .locator(".leaflet-marker-icon", {
      has: page.locator(`[data-delivery-id="${taken}"]`),
    })
    .dispatchEvent("click");
  await page
    .locator(".leaflet-popup")
    .getByLabel("Move to")
    .selectOption("Not in a group");
  await expect(page.getByTestId("unassigned-count")).toHaveText("1");
  const names = await cards.allInnerTexts();

  // …then ask for suggestions again: only that delivery is regrouped, into
  // a new group, and every existing group stays exactly as it was.
  await page.getByRole("button", { name: "Suggest groups" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Groups you already had weren't changed",
  );
  await expect(cards).toHaveCount(before + 1);
  expect((await cards.allInnerTexts()).slice(0, before)).toEqual(names);
  await expect(
    page.locator(`[data-route-id="${id}"] li[data-delivery-id]`),
  ).toHaveCount(stops - 1);
  await expect(page.getByTestId("unassigned-count")).toHaveText("0");
});
