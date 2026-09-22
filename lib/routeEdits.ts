import { getRouteColor } from "./colors";
import { BIKE_MAX_STOPS } from "./grouping";
import { normalizeRouteStops } from "./routing";
import type { Delivery, Route, RouteStop, RouteType } from "./types";

export const UNASSIGNED_ROUTE_ID = "unassigned";

export function createRoute(routes: Route[], type: RouteType): Route {
  const sameTypeCount = routes.filter((r) => r.type === type).length;
  const letter = String.fromCharCode(65 + sameTypeCount);
  const name = type === "walk" ? `Walk ${letter}` : `Bike ${letter}`;

  return {
    id: `${type}-manual-${Date.now()}`,
    name,
    type,
    color: getRouteColor(routes.length),
    stops: [],
  };
}

function splitIntoBikeRoutes(
  stops: RouteStop[],
  otherRoutes: Route[],
  originalName: string,
): Route[] {
  const chunks: RouteStop[][] = [];
  for (let i = 0; i < stops.length; i += BIKE_MAX_STOPS) {
    chunks.push(stops.slice(i, i + BIKE_MAX_STOPS));
  }

  const result: Route[] = [];
  for (let index = 0; index < chunks.length; index++) {
    const bikeCount =
      otherRoutes.filter((r) => r.type === "bike").length + index;
    result.push({
      id: `bike-split-${Date.now()}-${index}`,
      name:
        index === 0 && chunks.length === 1
          ? originalName
          : `Bike ${String.fromCharCode(65 + bikeCount)}`,
      type: "bike",
      color: getRouteColor(otherRoutes.length + index),
      stops: normalizeRouteStops(chunks[index]),
    });
  }
  return result;
}

/** Change a route between walk and bike. Splits into multiple bike routes if needed. */
export function changeRouteType(
  routes: Route[],
  routeId: string,
  newType: RouteType,
): Route[] {
  const route = routes.find((r) => r.id === routeId);
  if (!route || route.type === newType) return routes;

  const others = routes.filter((r) => r.id !== routeId);

  if (newType === "bike" && route.stops.length > BIKE_MAX_STOPS) {
    return [...others, ...splitIntoBikeRoutes(route.stops, others, route.name)];
  }

  return routes.map((r) => (r.id === routeId ? { ...r, type: newType } : r));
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

/** Move deliveries (from any route or unassigned) to the end of one group. */
export function moveManyDeliveriesToGroup(
  routes: Route[],
  unassigned: Delivery[],
  deliveryIds: string[],
  toRouteId: string,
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
    routes: strippedRoutes.map((route) =>
      route.id === toRouteId
        ? {
            ...route,
            stops: normalizeRouteStops([
              ...route.stops,
              ...moving.map((delivery) => ({ delivery, order: 0 })),
            ]),
          }
        : route,
    ),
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
