import type {
  RouteGeometryResult,
  RoutePoint,
  RoutingProfile,
  RoutingProvider,
} from "@/lib/routing/provider";

const ORS_BASE_URL = "https://api.heigit.org/openrouteservice/v2/directions";

interface OrsGeoJsonResponse {
  features: {
    geometry: { coordinates: [number, number][] };
    properties: { summary: { distance: number; duration: number } };
  }[];
}

/**
 * Calls OpenRouteService's Directions API. Server-side only — reads
 * ORS_API_KEY directly, never import this from a "use client" file.
 */
export const openRouteServiceProvider: RoutingProvider = {
  async getRouteGeometry(
    points: RoutePoint[],
    profile: RoutingProfile,
  ): Promise<RouteGeometryResult> {
    const apiKey = process.env.ORS_API_KEY;
    if (!apiKey) {
      throw new Error("ORS_API_KEY is not configured");
    }

    const response = await fetch(`${ORS_BASE_URL}/${profile}/geojson`, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        coordinates: points.map((p) => [p.longitude, p.latitude]),
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `OpenRouteService request failed (${response.status}): ${body}`,
      );
    }

    const data = (await response.json()) as OrsGeoJsonResponse;
    const feature = data.features[0];
    if (!feature) {
      throw new Error("OpenRouteService returned no route");
    }

    return {
      path: feature.geometry.coordinates.map(
        ([lng, lat]) => [lat, lng] as [number, number],
      ),
      distanceMeters: feature.properties.summary.distance,
      durationSeconds: feature.properties.summary.duration,
    };
  },
};
