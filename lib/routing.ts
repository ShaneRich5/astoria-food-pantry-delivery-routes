import { getRouteColor } from "./colors";
import { angleFromOrigin, haversineMiles } from "./distance";
import { groupBiking, groupWalking } from "./grouping";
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
    angle: angleFromOrigin(pantry, delivery),
  }));
}

function assignTransportMode(
  delivery: DeliveryWithMeta,
  walkRadiusMiles: number,
): RouteType {
  return delivery.distanceMiles <= walkRadiusMiles ? "walk" : "bike";
}

function resolveTransportMode(
  delivery: DeliveryWithMeta,
  walkRadiusMiles: number,
  typeOverrides?: DeliveryTypeOverrides,
): RouteType {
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

function orderNearestNeighbor(
  pantry: Pantry,
  deliveries: Delivery[],
): Delivery[] {
  const remaining = [...deliveries];
  const ordered: Delivery[] = [];
  let current: { latitude: number; longitude: number } = pantry;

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

function stripMeta(delivery: DeliveryWithMeta): Delivery {
  const { distanceMiles: _distance, angle: _angle, ...rest } = delivery;
  void _distance;
  void _angle;
  return rest;
}

function toStops(deliveries: Delivery[]): RouteStop[] {
  return deliveries.map((delivery, index) => ({
    delivery,
    order: index + 1,
  }));
}

function routeName(type: RouteType, index: number): string {
  const letter = String.fromCharCode(65 + index);
  return type === "walk" ? `Walk ${letter}` : `Bike ${letter}`;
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
      name: routeName(type, index),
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

  const walking = routable
    .filter(
      (d) =>
        resolveTransportMode(d, settings.walkRadiusMiles, typeOverrides) ===
        "walk",
    )
    .sort((a, b) => a.angle - b.angle);

  const biking = routable
    .filter(
      (d) =>
        resolveTransportMode(d, settings.walkRadiusMiles, typeOverrides) ===
        "bike",
    )
    .sort((a, b) => a.angle - b.angle);

  const walkGroups = groupWalking(walking);
  const bikeGroups = groupBiking(biking);

  const walkRoutes = buildRoutes(walkGroups, "walk", pantry, 0);
  const bikeRoutes = buildRoutes(
    bikeGroups,
    "bike",
    pantry,
    walkRoutes.length,
  );

  return {
    routes: [...walkRoutes, ...bikeRoutes],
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
