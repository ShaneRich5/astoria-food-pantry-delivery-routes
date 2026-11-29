export interface RoutePoint {
  latitude: number;
  longitude: number;
}

export type RoutingProfile = "foot-walking" | "cycling-regular" | "driving-car";

export interface RouteGeometryResult {
  /** Ordered [lat, lng] pairs following real streets. */
  path: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

export interface RoutingProvider {
  getRouteGeometry(
    points: RoutePoint[],
    profile: RoutingProfile,
  ): Promise<RouteGeometryResult>;
}
