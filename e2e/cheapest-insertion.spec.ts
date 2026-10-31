import { expect, test } from "@playwright/test";
import {
  cheapestInsertionIndex,
  moveManyDeliveriesToGroup,
} from "../lib/routeEdits";
import type { Delivery, Route } from "../lib/types";

// Stops strung north along a line of longitude from a start at 40.000.
const start = { latitude: 40, longitude: -73.9 };
function delivery(id: string, latitude: number): Delivery {
  return { id, recipientName: id, address: id, latitude, longitude: -73.9 };
}
const route: Route = {
  id: "r",
  name: "Walker 1",
  type: "walk",
  color: "#000",
  stops: [
    { delivery: delivery("a", 40.001), order: 1 },
    { delivery: delivery("c", 40.003), order: 2 },
  ],
};

test("a stop between two others goes between them", () => {
  expect(
    cheapestInsertionIndex(route.stops, delivery("b", 40.002), start),
  ).toBe(1);
});

test("a stop nearer the start than the first stop goes first", () => {
  expect(
    cheapestInsertionIndex(route.stops, delivery("z", 40.0005), start),
  ).toBe(0);
});

test("a stop past the last one goes last", () => {
  expect(
    cheapestInsertionIndex(route.stops, delivery("d", 40.004), start),
  ).toBe(2);
});

test("moving deliveries into a route slots each into place", () => {
  const { routes, unassigned } = moveManyDeliveriesToGroup(
    [route],
    [delivery("d", 40.004), delivery("b", 40.002)],
    ["d", "b"],
    "r",
    start,
  );
  expect(unassigned).toEqual([]);
  expect(routes[0].stops.map((s) => [s.delivery.id, s.order])).toEqual([
    ["a", 1],
    ["b", 2],
    ["c", 3],
    ["d", 4],
  ]);
});
