import { getRouteColor } from "./colors";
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

export function moveDeliveryBetweenGroups(
  routes: Route[],
  unassigned: Delivery[],
  fromRouteId: string,
  fromIndex: number,
  toRouteId: string,
  toIndex: number,
): { routes: Route[]; unassigned: Delivery[] } {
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
