import { expect, test } from "@playwright/test";
import { openRouteServiceProvider } from "../lib/routing/providers/openRouteService";
import type { RoutingProfile } from "../lib/routing/provider";

for (const profile of [
  "foot-walking",
  "cycling-regular",
  "driving-car",
] as RoutingProfile[]) {
  test(`ORS ${profile} uses the current HeiGIT service path`, async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = process.env.ORS_API_KEY;
    const requests: { url: string; init?: RequestInit }[] = [];
    process.env.ORS_API_KEY = "test-only-key";
    globalThis.fetch = async (input, init) => {
      requests.push({ url: String(input), init });
      return Response.json({
        features: [
          {
            geometry: {
              coordinates: [
                [-73.9, 40.7],
                [-73.91, 40.71],
              ],
            },
            properties: { summary: { distance: 1234, duration: 456 } },
          },
        ],
      });
    };
    try {
      const result = await openRouteServiceProvider.getRouteGeometry(
        [
          { latitude: 40.7, longitude: -73.9 },
          { latitude: 40.71, longitude: -73.91 },
        ],
        profile,
      );
      expect(requests).toHaveLength(1);
      expect(requests[0].url).toBe(
        `https://api.heigit.org/openrouteservice/v2/directions/${profile}/geojson`,
      );
      expect(requests[0].init?.method).toBe("POST");
      expect(new Headers(requests[0].init?.headers).get("Authorization")).toBe(
        "test-only-key",
      );
      expect(JSON.parse(String(requests[0].init?.body))).toEqual({
        coordinates: [
          [-73.9, 40.7],
          [-73.91, 40.71],
        ],
      });
      expect(result).toEqual({
        path: [
          [40.7, -73.9],
          [40.71, -73.91],
        ],
        distanceMeters: 1234,
        durationSeconds: 456,
      });
    } finally {
      globalThis.fetch = originalFetch;
      if (originalKey === undefined) delete process.env.ORS_API_KEY;
      else process.env.ORS_API_KEY = originalKey;
    }
  });
}
