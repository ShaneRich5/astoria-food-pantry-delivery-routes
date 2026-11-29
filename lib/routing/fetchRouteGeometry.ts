import type { Pantry, Route, RouteGeometry, RouteType } from "@/lib/types";
import { stopSignature } from "./geometryCache";
import type { RoutingProfile } from "./provider";

/** Street directions for each way a group travels. A cart goes where
 * people walk. */
export function routingProfile(type: RouteType): RoutingProfile {
  switch (type) {
    case "bike":
      return "cycling-regular";
    case "car":
      return "driving-car";
    default:
      return "foot-walking";
  }
}

/** Client-side call to the /api/route-geometry proxy. Returns null on failure. */
export async function fetchRouteGeometry(
  pantry: Pantry,
  route: Route,
): Promise<RouteGeometry | null> {
  if (route.stops.length === 0) return null;

  const profile = routingProfile(route.type);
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
