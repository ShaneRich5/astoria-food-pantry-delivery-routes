import { openRouteServiceProvider } from "@/lib/routing/providers/openRouteService";
import type { RoutePoint, RoutingProfile } from "@/lib/routing/provider";
import { createRateLimiter, guardRequest } from "@/lib/api/guard";

const NO_STORE = { "Cache-Control": "no-store" };

/** One request per group, plus retries; generous for a full plan. */
const limiter = createRateLimiter({ limit: 120, windowMs: 60_000 });

const VALID_PROFILES: RoutingProfile[] = [
  "foot-walking",
  "cycling-regular",
  "driving-car",
];

function isValidPoint(value: unknown): value is RoutePoint {
  if (typeof value !== "object" || value === null) return false;
  const point = value as Record<string, unknown>;
  return (
    typeof point.latitude === "number" &&
    typeof point.longitude === "number" &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180
  );
}

export async function POST(request: Request) {
  const refused = guardRequest(request, limiter);
  if (refused) return refused;

  const body = (await request.json().catch(() => null)) as {
    points?: unknown;
    profile?: unknown;
  } | null;

  const { points, profile } = body ?? {};

  if (
    !Array.isArray(points) ||
    points.length < 2 ||
    // The pantry, up to 19 stops, and the pantry again for a cart's return.
    points.length > 21 ||
    !points.every(isValidPoint)
  ) {
    return Response.json(
      { error: "points must be an array of 2-21 { latitude, longitude }" },
      { status: 400, headers: NO_STORE },
    );
  }

  if (
    typeof profile !== "string" ||
    !VALID_PROFILES.includes(profile as RoutingProfile)
  ) {
    return Response.json(
      { error: `profile must be one of: ${VALID_PROFILES.join(", ")}` },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const geometry = await openRouteServiceProvider.getRouteGeometry(
      points,
      profile as RoutingProfile,
    );
    return Response.json(geometry, { headers: NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // The upstream error body stays in the server log. The planner only needs
    // to know whether the key is missing (it says so) or the service failed.
    console.error("Street directions failed:", message);
    return Response.json(
      {
        error: message.startsWith("ORS_API_KEY")
          ? message
          : "The directions service didn't answer.",
      },
      { status: 502, headers: NO_STORE },
    );
  }
}
