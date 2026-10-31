const EARTH_RADIUS_MILES = 3958.8;
const METERS_PER_MILE = 1609.344;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Straight-line distance in miles using the Haversine formula. */
export function haversineMiles(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
}

export function metersToMiles(meters: number): number {
  return meters / METERS_PER_MILE;
}

/** Convert miles to meters for map overlays. */
export function milesToMeters(miles: number): number {
  return miles * METERS_PER_MILE;
}

/** Angle from origin to point in radians (-π to π). */
export function angleFromOrigin(
  origin: Coordinates,
  point: Coordinates,
): number {
  return Math.atan2(
    point.longitude - origin.longitude,
    point.latitude - origin.latitude,
  );
}
