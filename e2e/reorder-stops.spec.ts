import { expect, test } from "@playwright/test";
import { openFirstGroup, suggestGroups } from "./helpers";
import { shortStopOrder, tripMiles } from "../lib/routing";

const start = { latitude: 40, longitude: -73.9 };
const at = (id: string, latitude: number, longitude = -73.9) => ({
  id,
  latitude,
  longitude,
});

test("a zigzag along a line is straightened out", () => {
  const points = [
    at("c", 40.003),
    at("a", 40.001),
    at("d", 40.004),
    at("b", 40.002),
  ];
  expect(shortStopOrder(start, points).map((p) => p.id)).toEqual([
    "a",
    "b",
    "c",
    "d",
  ]);
});

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

test("finds the best order on a small scattered set", () => {
  const points = [
    at("p1", 40.001, -73.9),
    at("p2", 40.001, -73.902),
    at("p3", 40.0, -73.903),
    at("p4", 40.002, -73.901),
    at("p5", 40.003, -73.903),
    at("p6", 40.002, -73.899),
  ];
  const best = Math.min(
    ...permutations(points).map((order) => tripMiles(start, order)),
  );
  const ordered = shortStopOrder(start, points);
  expect(new Set(ordered.map((p) => p.id))).toEqual(
    new Set(points.map((p) => p.id)),
  );
  expect(tripMiles(start, ordered)).toBeCloseTo(best, 6);
});

test("long routes are ordered without losing or repeating stops", () => {
  // Twelve stops along a line, shuffled: too many to try every order.
  const ids = [7, 2, 11, 4, 9, 0, 5, 10, 1, 8, 3, 6];
  const points = ids.map((n) => at(`s${n}`, 40.001 + n * 0.001));
  expect(shortStopOrder(start, points).map((p) => p.id)).toEqual(
    [...ids].sort((a, b) => a - b).map((n) => `s${n}`),
  );
});

test("Suggest stop order reports the result", async ({ page }) => {
  await page.goto("/");
  await suggestGroups(page);
  await openFirstGroup(page);

  await page
    .getByRole("button", { name: "Suggest stop order" })
    .first()
    .click();
  await expect(
    page.getByText(
      /^(Put .+'s stops in a shorter order: .+ mi in straight lines\. Who's in it didn't change; Undo puts the old order back\.|.+'s stops are already in the shortest order found\.)$/,
    ),
  ).toBeVisible();
});
