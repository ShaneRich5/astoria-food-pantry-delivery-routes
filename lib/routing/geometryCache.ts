import { returnsToPantry } from "@/lib/types";
import type { Route } from "@/lib/types";

/** Changes whenever the stops, their order, their locations, the travel
 * mode, or whether the trip ends back at the pantry change. */
export function stopSignature(route: Route): string {
  const stops = route.stops
    .map(
      (s) =>
        `${s.delivery.id}@${s.delivery.latitude.toFixed(5)},${s.delivery.longitude.toFixed(5)}`,
    )
    .join(">");
  // Walking groups without a cart keep the signature they always had, so
  // their saved street paths stay current.
  const mode = returnsToPantry(route) ? `${route.type}+return` : route.type;
  return `${mode}:${stops}`;
}

export function isGeometryStale(route: Route): boolean {
  return (
    !route.geometry || route.geometry.stopIdsSignature !== stopSignature(route)
  );
}
