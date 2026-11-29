import { expect, test } from "@playwright/test";
import { formatRouteStats, routeStats } from "../lib/routeStats";
import { stopSignature } from "../lib/routing/geometryCache";
import type { Route } from "../lib/types";

const start = { latitude: 40, longitude: -73.9 };
const route: Route = {
  id: "r",
  name: "Walker 1",
  type: "walk",
  color: "#000",
  stops: [
    {
      order: 1,
      delivery: {
        id: "a",
        recipientName: "A",
        address: "A",
        // 0.01° of latitude is about 0.69 miles.
        latitude: 40.01,
        longitude: -73.9,
      },
    },
  ],
};

test("straight-line distance until the street path loads", () => {
  const stats = routeStats(route, start);
  expect(stats?.minutes).toBeNull();
  expect(formatRouteStats(stats!)).toBe("~0.7 mi straight line");
});

test("street distance and time once the path matches the stops", () => {
  const withPath: Route = {
    ...route,
    geometry: {
      path: [],
      distanceMeters: 1609.344 * 1.25,
      durationSeconds: 25 * 60,
      stopIdsSignature: stopSignature(route),
    },
  };
  expect(formatRouteStats(routeStats(withPath, start)!)).toBe(
    "1.3 mi · 25 min",
  );
  // A path for an older set of stops doesn't count.
  const stale = {
    ...withPath,
    geometry: { ...withPath.geometry!, stopIdsSignature: "old" },
  };
  expect(routeStats(stale, start)?.minutes).toBeNull();
});

test("route cards show their distance", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /generate routes/i }).click();
  await expect(page.getByText(/generated \d+ routes/i)).toBeVisible();
  await expect(
    page
      .getByText(/^(~\d+\.\d mi straight line|\d+\.\d mi · \d+ min)$/)
      .first(),
  ).toBeVisible();
});
