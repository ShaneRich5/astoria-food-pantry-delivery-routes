import { expect, test, type Page } from "./fixtures/test";
import { buildRouteSheet } from "../lib/route-sheet";
import { cheapestInsertionIndex, changeRouteType } from "../lib/routeEdits";
import { routeStats } from "../lib/routeStats";
import { shortStopOrder, tripMiles } from "../lib/routing";
import { routeSheetToText } from "../lib/share-route";
import { migratePlannerState } from "../lib/storage/migrate";
import type { PlannerState } from "../lib/storage/adapter";
import { PANTRY, ROUTE_TYPES, type Delivery, type Route } from "../lib/types";

// Walkers finish at their last stop unless they take a cart; then they
// bring it back and the trip ends at the pantry (#72).

const start = { latitude: 40, longitude: -73.9 };
function at(id: string, latitude: number, longitude = -73.9): Delivery {
  return { id, recipientName: id, address: id, latitude, longitude };
}

test("cart is not a travel mode of its own", () => {
  expect(ROUTE_TYPES).toEqual(["walk", "bike", "car"]);
});

test("a trip with a cart counts the walk back", () => {
  const out = tripMiles(start, [at("a", 40.01)]);
  expect(tripMiles(start, [at("a", 40.01)], start)).toBeCloseTo(out * 2);

  const route: Route = {
    id: "r",
    name: "Walker 1",
    type: "walk",
    color: "#000",
    stops: [{ delivery: at("a", 40.01), order: 1 }],
  };
  const oneWay = routeStats(route, start)!.miles;
  expect(routeStats({ ...route, cart: true }, start)!.miles).toBeCloseTo(
    oneWay * 2,
  );
  // A cart on anything but walkers means nothing.
  expect(
    routeStats({ ...route, type: "bike", cart: true }, start)!.miles,
  ).toBeCloseTo(oneWay);
});

test("stop order plans around the trip back", () => {
  // Two stops due north, two north-east. One way, the far end of either
  // arm is the natural finish; going back, the loop matters.
  const points = [
    at("n1", 40.002),
    at("n2", 40.004),
    at("e1", 40.002, -73.897),
    at("e2", 40.004, -73.897),
  ];
  const loop = shortStopOrder(start, points, start);
  const oneWay = shortStopOrder(start, points);
  expect(tripMiles(start, loop, start)).toBeLessThanOrEqual(
    tripMiles(start, oneWay, start) + 1e-9,
  );
  // Going out one arm and back the other, not to the far end and back.
  expect(loop.map((p) => p.id)).toEqual(
    expect.arrayContaining(["n1", "n2", "e1", "e2"]),
  );
  const first = loop[0].id[0];
  const last = loop[3].id[0];
  expect(first).not.toBe(last);
});

test("longer routes plan around the trip back too", () => {
  const points = Array.from({ length: 12 }, (_, i) =>
    at(`p${i}`, 40 + 0.003 * Math.sin(i), -73.9 + 0.003 * Math.cos(i * 1.7)),
  );
  const loop = shortStopOrder(start, points, start);
  expect(new Set(loop.map((p) => p.id)).size).toBe(12);
  expect(tripMiles(start, loop, start)).toBeLessThanOrEqual(
    tripMiles(start, points, start) + 1e-9,
  );
});

test("a stop on the way home goes last when the cart comes back", () => {
  // Out north, then east; "home" sits between the east stop and the
  // pantry.
  const stops = [
    { delivery: at("north", 40.01), order: 1 },
    { delivery: at("east", 40.002, -73.888), order: 2 },
  ];
  const home = at("home", 40.0005, -73.894);
  expect(cheapestInsertionIndex(stops, home, start)).not.toBe(2);
  expect(cheapestInsertionIndex(stops, home, start, start)).toBe(2);
});

test("only walkers keep a cart when the travel mode changes", () => {
  const walker: Route = {
    id: "w",
    name: "Walker 1",
    type: "walk",
    color: "#000",
    stops: [],
    cart: true,
  };
  const [biker] = changeRouteType([walker], "w", "bike");
  expect(biker.cart).toBe(false);
});

test("saved Cart groups become walkers with a cart", () => {
  const raw = {
    deliveries: [at("a", 40.01)],
    routes: [
      {
        id: "w1",
        name: "Walker 1",
        type: "walk",
        color: "#111",
        stops: [],
      },
      {
        id: "c1",
        name: "Cart 1",
        type: "cart",
        color: "#222",
        stops: [{ delivery: at("a", 40.01), order: 1 }],
        locked: true,
      },
      {
        id: "c2",
        name: "Steinway carts",
        type: "cart",
        color: "#333",
        stops: [],
      },
    ],
    unassigned: [],
    settings: {},
  } as unknown as PlannerState;
  const { routes } = migratePlannerState(raw);
  expect(routes.map((r) => [r.name, r.type, r.cart ?? false])).toEqual([
    ["Walker 1", "walk", false],
    ["Walker 2", "walk", true],
    ["Steinway carts", "walk", true],
  ]);
  // Everything else stays as saved.
  expect(routes[1]).toMatchObject({ id: "c1", color: "#222", locked: true });
  expect(routes[1].stops.map((s) => s.delivery.id)).toEqual(["a"]);
});

test("route sheets say to bring the cart back", () => {
  const route: Route = {
    id: "r",
    name: "Walker 4",
    type: "walk",
    color: "#000",
    stops: [{ delivery: at("a", 40.77), order: 1 }],
    cart: true,
  };
  const sheet = buildRouteSheet(route, PANTRY);
  expect(sheet.modeLabel).toBe("Walking with a cart");
  expect(sheet.returnTo?.name).toBe(PANTRY.name);
  const text = routeSheetToText(
    sheet,
    { includePhones: false, includeNotes: false },
    new Date(2026, 11, 5),
  );
  expect(text).toContain(`End: bring the cart back to ${PANTRY.name}`);

  const noCart = buildRouteSheet({ ...route, cart: false }, PANTRY);
  expect(noCart.modeLabel).toBe("Walking");
  expect(noCart.returnTo).toBeNull();
});

// In the planner.

function delivery(n: number, bags = 1): Delivery {
  return {
    id: `d${n}`,
    recipientName: `Person ${n}`,
    address: `${n} Test St`,
    latitude: 40.766,
    longitude: -73.912 + n * 0.0025,
    bags,
  };
}

function seed(page: Page, routes: Route[], deliveries: Delivery[]) {
  return page.addInitScript(
    (state) => {
      if (window.sessionStorage.getItem("seeded")) return;
      window.sessionStorage.setItem("seeded", "1");
      window.localStorage.setItem(
        "astoria-route-planner",
        JSON.stringify(state),
      );
    },
    {
      deliveries,
      routes,
      unassigned: [],
      settings: {},
      deliverySource: "mock",
    },
  );
}

test("a walking group with 3+ bags is offered a cart, and keeps it", async ({
  page,
}) => {
  const [d1, d2] = [delivery(1, 2), delivery(2, 1)];
  await seed(
    page,
    [
      {
        id: "g",
        name: "Walker 1",
        type: "walk",
        color: "#2563eb",
        stops: [
          { delivery: d1, order: 1 },
          { delivery: d2, order: 2 },
        ],
      },
    ],
    [d1, d2],
  );
  await page.goto("/");
  const card = page.locator('[data-route-id="g"]');
  await card.locator("div").first().click();

  await expect(
    card.getByText("3 bags: offer a cart if one is free."),
  ).toBeVisible();
  await expect(card.getByRole("option", { name: "Cart" })).toHaveCount(0);

  await card.getByRole("checkbox", { name: "Cart" }).check();
  await expect(card).toContainText("Walking with a cart · 2 stops · 3 bags");
  await expect(card).toContainText("Back to the pantry with the cart");
  await expect(card.getByText("offer a cart if one is free")).toHaveCount(0);

  // It's saved.
  await page.reload();
  await expect(page.locator('[data-route-id="g"]')).toContainText(
    "Walking with a cart",
  );
});
