import { getRouteColor, ROUTE_COLOR_COUNT } from "./colors";
import { haversineMiles, type Coordinates } from "./distance";
import { uniqueId } from "./ids";
import { isAutoRouteName, nextRouteName } from "./routeNames";
import { normalizeRouteStops, shortStopOrder } from "./routing";
import { returnsToPantry } from "./types";
import type { Delivery, Route, RouteStop, RouteType } from "./types";

export const UNASSIGNED_ROUTE_ID = "unassigned";

/** The first group color no group is using yet (cycling once all are). */
export function nextFreeColor(routes: Route[]): string {
  const used = new Set(routes.map((r) => r.color));
  for (let i = 0; i < ROUTE_COLOR_COUNT; i++) {
    if (!used.has(getRouteColor(i))) return getRouteColor(i);
  }
  return getRouteColor(routes.length);
}

export function createRoute(routes: Route[], type: RouteType): Route {
  return {
    id: uniqueId(`${type}-manual`),
    name: nextRouteName(routes, type),
    type,
    color: nextFreeColor(routes),
    stops: [],
  };
}

/** Changes how a group travels. Its stops stay exactly as they are: there
 * is no limit on how many stops or bags a group of any kind can take. */
export function changeRouteType(
  routes: Route[],
  routeId: string,
  newType: RouteType,
): Route[] {
  const route = routes.find((r) => r.id === routeId);
  if (!route || route.type === newType) return routes;

  const others = routes.filter((r) => r.id !== routeId);
  // "Walker 3" turned into a bike route becomes the next "Biker N"; names
  // someone typed in stay as they are.
  const name = isAutoRouteName(route.name, route.type)
    ? nextRouteName(others, newType)
    : route.name;
  // A cart only goes with walkers.
  return routes.map((r) =>
    r.id === routeId
      ? { ...r, type: newType, name, cart: newType === "walk" && r.cart }
      : r,
  );
}

/** Gives a walking group one of the pantry's carts, or takes it away.
 * Who's in it and their order stay as they are. */
export function setRouteCart(
  routes: Route[],
  routeId: string,
  cart: boolean,
): Route[] {
  return routes.map((r) =>
    r.id === routeId && r.type === "walk" ? { ...r, cart } : r,
  );
}

/** Re-sequences one route's stops into a short trip from `start` (and back
 * to it, for walkers with a cart); which deliveries are on it doesn't
 * change. */
export function reorderRouteStops(
  routes: Route[],
  routeId: string,
  start: Coordinates,
): Route[] {
  return routes.map((route) => {
    if (route.id !== routeId) return route;
    const ordered = shortStopOrder(
      start,
      route.stops.map((s) => s.delivery),
      returnsToPantry(route) ? start : undefined,
    );
    return {
      ...route,
      stops: normalizeRouteStops(
        ordered.map((delivery) => ({ delivery, order: 0 })),
      ),
    };
  });
}

/**
 * Fits freshly generated routes in around routes locked by hand. Locked
 * routes come through untouched; a generated route whose id or name a
 * locked one already has gets a new one, and generated routes take the
 * colors locked routes aren't using first.
 */
export function withLockedRoutes(locked: Route[], generated: Route[]): Route[] {
  const lockedColors = new Set(locked.map((r) => r.color));
  const freeColors = Array.from({ length: ROUTE_COLOR_COUNT }, (_, i) =>
    getRouteColor(i),
  ).filter((color) => !lockedColors.has(color));

  const result = [...locked];
  generated.forEach((route, index) => {
    const idTaken = result.some((r) => r.id === route.id);
    const nameTaken = result.some((r) => r.name === route.name);
    result.push({
      ...route,
      id: idTaken ? uniqueId(route.type) : route.id,
      name: nameTaken ? nextRouteName(result, route.type) : route.name,
      color:
        freeColors.length > 0
          ? freeColors[index % freeColors.length]
          : route.color,
    });
  });
  return result;
}

function insertStop(
  routes: Route[],
  toRouteId: string,
  toIndex: number,
  stop: RouteStop,
  fromRouteId: string,
  fromIndex: number,
): Route[] {
  return routes.map((route) => {
    if (route.id !== toRouteId) return route;
    const stops = [...route.stops];
    const insertAt =
      fromRouteId === toRouteId && fromIndex < toIndex ? toIndex - 1 : toIndex;
    stops.splice(insertAt, 0, stop);
    return { ...route, stops: normalizeRouteStops(stops) };
  });
}

function removeStopFromRoute(
  routes: Route[],
  fromRouteId: string,
  fromIndex: number,
): { routes: Route[]; stop: RouteStop | null } {
  const fromRoute = routes.find((r) => r.id === fromRouteId);
  const stop = fromRoute?.stops[fromIndex] ?? null;
  if (!stop) return { routes, stop: null };

  const nextRoutes = routes.map((route) => {
    if (route.id !== fromRouteId) return route;
    const stops = route.stops.filter((_, i) => i !== fromIndex);
    return { ...route, stops: normalizeRouteStops(stops) };
  });

  return { routes: nextRoutes, stop };
}

/**
 * The gap in a route (0 is before the first stop, `stops.length` after the
 * last) where visiting `point` adds the least straight-line distance to the
 * trip out from `start` through every stop, and on to `end` when the trip
 * finishes there (walkers with a cart, back at the pantry).
 */
export function cheapestInsertionIndex(
  stops: RouteStop[],
  point: Coordinates,
  start: Coordinates,
  end?: Coordinates,
): number {
  let bestIndex = stops.length;
  let bestCost = Infinity;
  for (let i = 0; i <= stops.length; i++) {
    const previous = i === 0 ? start : stops[i - 1].delivery;
    const next = i < stops.length ? stops[i].delivery : end;
    const cost =
      haversineMiles(previous, point) +
      (next ? haversineMiles(point, next) - haversineMiles(previous, next) : 0);
    if (cost < bestCost) {
      bestCost = cost;
      bestIndex = i;
    }
  }
  return bestIndex;
}

/**
 * Move deliveries (from any route or unassigned) into one group. Each goes
 * where it lengthens the route from `start` the least, so a stop picked on
 * the map doesn't land at the end and need dragging into place.
 */
export function moveManyDeliveriesToGroup(
  routes: Route[],
  unassigned: Delivery[],
  deliveryIds: string[],
  toRouteId: string,
  start: Coordinates,
): { routes: Route[]; unassigned: Delivery[] } {
  const ids = new Set(deliveryIds);
  const byId: Record<string, Delivery> = {};
  for (const d of unassigned) byId[d.id] = d;
  for (const route of routes) {
    for (const stop of route.stops) byId[stop.delivery.id] = stop.delivery;
  }
  const moving = deliveryIds.filter((id) => byId[id]).map((id) => byId[id]);

  const strippedRoutes = routes.map((route) => ({
    ...route,
    stops: normalizeRouteStops(
      route.stops.filter((s) => !ids.has(s.delivery.id)),
    ),
  }));
  const strippedUnassigned = unassigned.filter((d) => !ids.has(d.id));

  if (toRouteId === UNASSIGNED_ROUTE_ID) {
    return {
      routes: strippedRoutes,
      unassigned: [...strippedUnassigned, ...moving],
    };
  }

  return {
    routes: strippedRoutes.map((route) => {
      if (route.id !== toRouteId) return route;
      const stops = [...route.stops];
      const end = returnsToPantry(route) ? start : undefined;
      for (const delivery of moving) {
        const index = cheapestInsertionIndex(stops, delivery, start, end);
        stops.splice(index, 0, { delivery, order: 0 });
      }
      return { ...route, stops: normalizeRouteStops(stops) };
    }),
    unassigned: strippedUnassigned,
  };
}

export function moveDeliveryBetweenGroups(
  routes: Route[],
  unassigned: Delivery[],
  fromRouteId: string,
  fromIndex: number,
  toRouteId: string,
  toIndex: number,
): { routes: Route[]; unassigned: import("./types").Delivery[] } {
  if (fromRouteId === toRouteId) {
    if (fromRouteId === UNASSIGNED_ROUTE_ID) {
      return { routes, unassigned };
    }
    const nextRoutes = routes.map((route) => {
      if (route.id !== fromRouteId) return route;
      const stops = [...route.stops];
      const [removed] = stops.splice(fromIndex, 1);
      if (!removed) return route;
      const insertAt = fromIndex < toIndex ? toIndex - 1 : toIndex;
      stops.splice(insertAt, 0, removed);
      return { ...route, stops: normalizeRouteStops(stops) };
    });
    return { routes: nextRoutes, unassigned };
  }

  let nextRoutes = routes;
  let nextUnassigned = unassigned;
  let stop: RouteStop | null = null;
  let delivery: Delivery | null = null;

  if (fromRouteId === UNASSIGNED_ROUTE_ID) {
    delivery = unassigned[fromIndex] ?? null;
    if (!delivery) return { routes, unassigned };
    nextUnassigned = unassigned.filter((_, i) => i !== fromIndex);
    stop = { delivery, order: 0 };
  } else {
    const removed = removeStopFromRoute(routes, fromRouteId, fromIndex);
    nextRoutes = removed.routes;
    stop = removed.stop;
  }

  if (!stop) return { routes, unassigned };

  if (toRouteId === UNASSIGNED_ROUTE_ID) {
    nextUnassigned = [...nextUnassigned, stop.delivery];
    return { routes: nextRoutes, unassigned: nextUnassigned };
  }

  nextRoutes = insertStop(
    nextRoutes,
    toRouteId,
    toIndex,
    stop,
    fromRouteId,
    fromIndex,
  );

  return { routes: nextRoutes, unassigned: nextUnassigned };
}

/** Which locked group, if any, each locked delivery is on. */
export function lockedGroupOf(routes: Route[]): Map<string, Route> {
  const byDelivery = new Map<string, Route>();
  for (const route of routes) {
    if (!route.locked) continue;
    for (const stop of route.stops) byDelivery.set(stop.delivery.id, route);
  }
  return byDelivery;
}

export interface GuardedMove {
  routes: Route[];
  unassigned: Delivery[];
  /** Deliveries that moved. */
  moved: string[];
  /** Deliveries left where they were because their group is locked. */
  keptLocked: { deliveryId: string; route: Route }[];
  /** Set when the destination itself is locked, so nothing moved. */
  lockedTarget: Route | null;
}

/**
 * moveManyDeliveriesToGroup, except that a locked group is never changed:
 * deliveries on one stay put, and a locked destination takes nothing.
 */
export function moveRespectingLocks(
  routes: Route[],
  unassigned: Delivery[],
  deliveryIds: string[],
  toRouteId: string,
  start: Coordinates,
): GuardedMove {
  const target = routes.find((r) => r.id === toRouteId) ?? null;
  if (target?.locked) {
    return {
      routes,
      unassigned,
      moved: [],
      keptLocked: [],
      lockedTarget: target,
    };
  }
  const locked = lockedGroupOf(routes);
  const keptLocked: GuardedMove["keptLocked"] = [];
  const moved: string[] = [];
  for (const id of deliveryIds) {
    const lockedRoute = locked.get(id);
    if (lockedRoute && lockedRoute.id !== toRouteId) {
      keptLocked.push({ deliveryId: id, route: lockedRoute });
    } else {
      moved.push(id);
    }
  }
  const result = moveManyDeliveriesToGroup(
    routes,
    unassigned,
    moved,
    toRouteId,
    start,
  );
  return { ...result, moved, keptLocked, lockedTarget: null };
}
