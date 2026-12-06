import { openRouteServiceProvider } from "@/lib/routing/providers/openRouteService";
import type { RoutePoint, RoutingProfile } from "@/lib/routing/provider";

const VALID_PROFILES: RoutingProfile[] = [
  "foot-walking",
  "cycling-regular",
  "driving-car",
];

function isValidPoint(value: unknown): value is RoutePoint {
  if (typeof value !== "object" || value === null) return false;
  const point = value as Record<string, unknown>;
  return (
    typeof point.latitude === "number" && typeof point.longitude === "number"
  );
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    points?: unknown;
    profile?: unknown;
  };

  const { points, profile } = body;

  if (
    !Array.isArray(points) ||
    points.length < 2 ||
    // The pantry, up to 19 stops, and the pantry again for a cart's return.
    points.length > 21 ||
    !points.every(isValidPoint)
  ) {
    return Response.json(
      { error: "points must be an array of 2-21 { latitude, longitude }" },
      { status: 400 },
    );
  }

  if (
    typeof profile !== "string" ||
    !VALID_PROFILES.includes(profile as RoutingProfile)
  ) {
    return Response.json(
      { error: `profile must be one of: ${VALID_PROFILES.join(", ")}` },
      { status: 400 },
    );
  }

  try {
    const geometry = await openRouteServiceProvider.getRouteGeometry(
      points,
      profile as RoutingProfile,
    );
    return Response.json(geometry);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Routing failed" },
      { status: 502 },
    );
  }
}
