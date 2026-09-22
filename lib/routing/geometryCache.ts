import type { Route } from "@/lib/types";

/** Changes whenever the stops, their order, their locations, or the travel mode change. */
export function stopSignature(route: Route): string {
  const stops = route.stops
    .map(
      (s) =>
        `${s.delivery.id}@${s.delivery.latitude.toFixed(5)},${s.delivery.longitude.toFixed(5)}`,
    )
    .join(">");
  return `${route.type}:${stops}`;
}

export function isGeometryStale(route: Route): boolean {
  return (
    !route.geometry || route.geometry.stopIdsSignature !== stopSignature(route)
  );
}
