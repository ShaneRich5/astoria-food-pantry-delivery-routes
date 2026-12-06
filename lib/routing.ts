import { getRouteColor } from "./colors";
import { haversineMiles, type Coordinates } from "./distance";
import { groupBiking, groupWalking } from "./grouping";
import { nameGeneratedRoutes, routeName } from "./routeNames";
import type {
  Delivery,
  DeliveryTypeOverrides,
  DeliveryWithMeta,
  Pantry,
  Route,
  RoutePlan,
  RouteStop,
  RouteType,
  Settings,
} from "./types";

function enrichDeliveries(
  deliveries: Delivery[],
  pantry: Pantry,
): DeliveryWithMeta[] {
  return deliveries.map((delivery) => ({
    ...delivery,
    distanceMiles: haversineMiles(pantry, delivery),
  }));
}

// Near the walk radius, whether a stop should walk depends on its
// neighbors, not on which side of the line it falls. Within this band (a
// third of the radius for small radii), a stop walks only if it fits into a
// compact walking group, and otherwise rides; see groupWalking.
const FLEXIBLE_BAND_MILES = 0.1;

function assignTransportMode(
  delivery: DeliveryWithMeta,
  walkRadiusMiles: number,
): RouteType | "flexible" {
  const band = Math.min(FLEXIBLE_BAND_MILES, walkRadiusMiles / 3);
  if (delivery.distanceMiles <= walkRadiusMiles - band) return "walk";
  if (delivery.distanceMiles > walkRadiusMiles + band) return "bike";
  return "flexible";
}

function resolveTransportMode(
  delivery: DeliveryWithMeta,
  walkRadiusMiles: number,
  typeOverrides?: DeliveryTypeOverrides,
): RouteType | "flexible" {
  if (typeOverrides?.[delivery.id]) {
    return typeOverrides[delivery.id];
  }
  return assignTransportMode(delivery, walkRadiusMiles);
}

/** Build type overrides from current route assignments (used on recompute). */
export function buildTypeOverridesFromRoutes(
  routes: Route[],
): DeliveryTypeOverrides {
  const overrides: DeliveryTypeOverrides = {};
  for (const route of routes) {
    for (const stop of route.stops) {
      overrides[stop.delivery.id] = route.type;
    }
  }
  return overrides;
}

function orderNearestNeighbor<T extends Coordinates>(
  start: Coordinates,
  points: T[],
): T[] {
  const remaining = [...points];
  const ordered: T[] = [];
  let current: Coordinates = start;

  while (remaining.length > 0) {
    let nearestIndex = 0;
    let nearestDistance = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const distance = haversineMiles(current, remaining[i]);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    const next = remaining.splice(nearestIndex, 1)[0];
    ordered.push(next);
    current = next;
  }

  return ordered;
}

/** Straight-line miles from `start` through each point in turn, then on
 * to `end` when the trip finishes somewhere (a cart back at the pantry). */
export function tripMiles(
  start: Coordinates,
  points: Coordinates[],
  end?: Coordinates,
): number {
  let total = 0;
  let previous = start;
  for (const point of points) {
    total += haversineMiles(previous, point);
    previous = point;
  }
  if (end && points.length > 0) total += haversineMiles(previous, end);
  return total;
}

/** Routes up to this long get the best order by trying every one: at most
 * 8! orders, and pruning skips most of them. */
const EXACT_ORDER_MAX_STOPS = 8;

function bestOrderExhaustive<T extends Coordinates>(
  start: Coordinates,
  points: T[],
  end?: Coordinates,
): T[] {
  let best = points;
  let bestMiles = tripMiles(start, points, end);
  const used = points.map(() => false);
  const path: T[] = [];

  function visit(from: Coordinates, miles: number) {
    if (miles >= bestMiles) return;
    if (path.length === points.length) {
      const total = end ? miles + haversineMiles(from, end) : miles;
      if (total < bestMiles) {
        best = [...path];
        bestMiles = total;
      }
      return;
    }
    points.forEach((point, i) => {
      if (used[i]) return;
      used[i] = true;
      path.push(point);
      visit(point, miles + haversineMiles(from, point));
      path.pop();
      used[i] = false;
    });
  }

  visit(start, 0);
  return best;
}

/**
 * A short order to visit `points` in, setting out from `start` and, when
 * given, finishing at `end` (a cart going back to the pantry). Small
 * routes get the shortest order outright; longer ones get nearest neighbor
 * followed by 2-opt — reverse any run of stops that shortens the trip,
 * until none does — which undoes the crossings nearest neighbor leaves.
 */
export function shortStopOrder<T extends Coordinates>(
  start: Coordinates,
  points: T[],
  end?: Coordinates,
): T[] {
  if (points.length <= EXACT_ORDER_MAX_STOPS) {
    return bestOrderExhaustive(start, points, end);
  }
  const order = orderNearestNeighbor(start, points);
  const n = order.length;
  // Position 0 is the start and n + 1 the end; both stay put.
  const at = (i: number): Coordinates =>
    i === 0 ? start : i === n + 1 ? end! : order[i - 1];
  const hasNext = (k: number) => k < n || end !== undefined;
  let improved = true;
  while (improved) {
    improved = false;
    // Reverse runs within positions 1..n.
    for (let i = 1; i < n; i++) {
      for (let k = i + 1; k <= n; k++) {
        const before =
          haversineMiles(at(i - 1), at(i)) +
          (hasNext(k) ? haversineMiles(at(k), at(k + 1)) : 0);
        const after =
          haversineMiles(at(i - 1), at(k)) +
          (hasNext(k) ? haversineMiles(at(i), at(k + 1)) : 0);
        if (after < before - 1e-9) {
          const reversed = order.slice(i - 1, k).reverse();
          order.splice(i - 1, k - i + 1, ...reversed);
          improved = true;
        }
      }
    }
  }
  return order;
}

function stripMeta(delivery: DeliveryWithMeta): Delivery {
  const { distanceMiles: _distance, ...rest } = delivery;
  void _distance;
  return rest;
}

function toStops(deliveries: Delivery[]): RouteStop[] {
  return deliveries.map((delivery, index) => ({
    delivery,
    order: index + 1,
  }));
}

function buildRoutes(
  groups: DeliveryWithMeta[][],
  type: RouteType,
  pantry: Pantry,
  colorOffset: number,
): Route[] {
  return groups.map((group, index) => {
    const ordered = orderNearestNeighbor(pantry, group);
    return {
      id: `${type}-${index}`,
      name: routeName(type, index + 1),
      type,
      color: getRouteColor(colorOffset + index),
      stops: toStops(ordered),
    };
  });
}

/** Generate route recommendations from deliveries and settings. */
export function generateRoutes(
  deliveries: Delivery[],
  settings: Settings,
  pantry: Pantry,
  options?: {
    includeAllDeliveries?: boolean;
    typeOverrides?: DeliveryTypeOverrides;
  },
): RoutePlan {
  const enriched = enrichDeliveries(deliveries, pantry);
  const includeAll = options?.includeAllDeliveries ?? false;
  const typeOverrides = options?.typeOverrides;

  const routable = includeAll
    ? enriched
    : enriched.filter((d) => d.distanceMiles <= settings.bikeRadiusMiles);

  const unassigned = includeAll
    ? []
    : enriched
        .filter((d) => d.distanceMiles > settings.bikeRadiusMiles)
        .map(stripMeta);

  const modeOf = (d: DeliveryWithMeta) =>
    resolveTransportMode(d, settings.walkRadiusMiles, typeOverrides);
  const walking = routable.filter((d) => modeOf(d) === "walk");
  const flexible = routable.filter((d) => modeOf(d) === "flexible");
  const biking = routable.filter((d) => modeOf(d) === "bike");

  const { groups: walkGroups, declined } = groupWalking(walking, flexible, {
    method: settings.groupingMethod,
    pantry,
  });
  const bikeGroups = groupBiking([...biking, ...declined]);

  const walkRoutes = buildRoutes(walkGroups, "walk", pantry, 0);
  const bikeRoutes = buildRoutes(bikeGroups, "bike", pantry, walkRoutes.length);

  return {
    routes: nameGeneratedRoutes([...walkRoutes, ...bikeRoutes], deliveries),
    unassigned,
  };
}

/** Re-number stop order within a route after edits. */
export function normalizeRouteStops(stops: RouteStop[]): RouteStop[] {
  return stops.map((stop, index) => ({
    ...stop,
    order: index + 1,
  }));
}
