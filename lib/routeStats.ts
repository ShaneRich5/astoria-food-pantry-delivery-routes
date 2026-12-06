import { haversineMiles, metersToMiles, type Coordinates } from "./distance";
import { isGeometryStale } from "./routing/geometryCache";
import { returnsToPantry } from "./types";
import type { Route } from "./types";

export interface RouteStats {
  miles: number;
  /** Travel time along the streets; null when only the straight-line
   * distance is known. */
  minutes: number | null;
}

/**
 * How far a route goes from `start` through its stops, and back to `start`
 * for walkers with a cart (see returnsToPantry): along the streets
 * once its street path has loaded for the current stops, and otherwise in
 * straight lines between them.
 */
export function routeStats(
  route: Route,
  start: Coordinates,
): RouteStats | null {
  if (route.stops.length === 0) return null;
  if (route.geometry && !isGeometryStale(route)) {
    return {
      miles: metersToMiles(route.geometry.distanceMeters),
      minutes: Math.round(route.geometry.durationSeconds / 60),
    };
  }
  let miles = 0;
  let previous = start;
  for (const stop of route.stops) {
    miles += haversineMiles(previous, stop.delivery);
    previous = stop.delivery;
  }
  if (returnsToPantry(route)) miles += haversineMiles(previous, start);
  return { miles, minutes: null };
}

export function formatRouteStats(stats: RouteStats): string {
  const miles = `${stats.miles.toFixed(1)} mi`;
  return stats.minutes === null
    ? `~${miles} straight line`
    : `${miles} · ${stats.minutes} min`;
}
