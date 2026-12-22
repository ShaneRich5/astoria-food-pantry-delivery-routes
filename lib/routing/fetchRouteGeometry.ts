import { returnsToPantry } from "@/lib/types";
import type { Pantry, Route, RouteGeometry, RouteType } from "@/lib/types";
import { stopSignature } from "./geometryCache";
import type { RoutingProfile } from "./provider";

/** Street directions for each way a group travels. Walkers with a cart
 * go where people walk. */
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

/** The most stops the directions service takes in one request (plus the
 * pantry at the start, and again at the end for walkers with a cart); see
 * app/api/route-geometry. Groups can be any size; only their
 * street directions stop at this. */
export const MAX_DIRECTIONS_STOPS = 19;

export type GeometryResult =
  | { ok: true; geometry: RouteGeometry }
  | {
      ok: false;
      /** Why, in words a volunteer can act on. */
      reason: string;
      /** What the server said, for whoever looks into it. */
      detail?: string;
    };

function plainReason(status: number, detail: string | undefined): string {
  if (detail?.includes("ORS_API_KEY")) {
    return "street directions aren't set up on this server yet";
  }
  if (status === 400) {
    return "the directions service couldn't use this group's stops";
  }
  if (status === 429) {
    return "too many directions requests just now; wait a minute and try again";
  }
  return "the directions service didn't answer";
}

/**
 * Street directions for a group, through the /api/route-geometry proxy,
 * using the group's travel mode. A failure says why and changes nothing:
 * the group keeps its stops and order, and shows straight-line distances.
 */
export async function loadRouteGeometry(
  pantry: Pantry,
  route: Route,
): Promise<GeometryResult> {
  if (route.stops.length === 0) {
    return { ok: false, reason: "the group has no stops yet" };
  }
  if (route.stops.length > MAX_DIRECTIONS_STOPS) {
    return {
      ok: false,
      reason: `street directions can only cover ${MAX_DIRECTIONS_STOPS} stops at a time, and this group has ${route.stops.length}`,
    };
  }

  const profile = routingProfile(route.type);
  const pantryPoint = {
    latitude: pantry.latitude,
    longitude: pantry.longitude,
  };
  const points = [
    pantryPoint,
    ...route.stops.map((s) => ({
      latitude: s.delivery.latitude,
      longitude: s.delivery.longitude,
    })),
    ...(returnsToPantry(route) ? [pantryPoint] : []),
  ];

  try {
    const response = await fetch("/api/route-geometry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points, profile }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      return {
        ok: false,
        reason: plainReason(response.status, body?.error),
        detail: body?.error,
      };
    }

    const data = (await response.json()) as {
      path: [number, number][];
      distanceMeters: number;
      durationSeconds: number;
    };
    return {
      ok: true,
      geometry: { ...data, stopIdsSignature: stopSignature(route) },
    };
  } catch (error) {
    return {
      ok: false,
      reason: "the planner couldn't reach the directions service",
      detail: error instanceof Error ? error.message : undefined,
    };
  }
}

/** Client-side call to the /api/route-geometry proxy. Returns null on failure. */
export async function fetchRouteGeometry(
  pantry: Pantry,
  route: Route,
): Promise<RouteGeometry | null> {
  const result = await loadRouteGeometry(pantry, route);
  return result.ok ? result.geometry : null;
}
