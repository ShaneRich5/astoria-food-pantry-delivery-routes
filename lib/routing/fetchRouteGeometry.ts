import type { Pantry, Route, RouteGeometry } from "@/lib/types";
import { stopSignature } from "./geometryCache";
import type { RoutingProfile } from "./provider";

/** Client-side call to the /api/route-geometry proxy. Returns null on failure. */
export async function fetchRouteGeometry(
  pantry: Pantry,
  route: Route,
): Promise<RouteGeometry | null> {
  if (route.stops.length === 0) return null;

  const profile: RoutingProfile =
    route.type === "bike" ? "cycling-regular" : "foot-walking";
  const points = [
    { latitude: pantry.latitude, longitude: pantry.longitude },
    ...route.stops.map((s) => ({
      latitude: s.delivery.latitude,
      longitude: s.delivery.longitude,
    })),
  ];

  try {
    const response = await fetch("/api/route-geometry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points, profile }),
    });
    if (!response.ok) return null;

    const data = (await response.json()) as {
      path: [number, number][];
      distanceMeters: number;
      durationSeconds: number;
    };
    return { ...data, stopIdsSignature: stopSignature(route) };
  } catch {
    return null;
  }
}
