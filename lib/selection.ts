import type { Delivery, Route } from "./types";

/** A [latitude, longitude] corner of a drawn selection shape. */
export type LatLngTuple = [number, number];

/**
 * Whether a point is inside a polygon (ray casting). The shapes people draw
 * on the map are a few miles across at most, so treating latitude and
 * longitude as flat coordinates is accurate enough.
 */
export function pointInPolygon(
  point: { latitude: number; longitude: number },
  polygon: LatLngTuple[],
): boolean {
  if (polygon.length < 3) return false;
  const x = point.longitude;
  const y = point.latitude;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const crosses =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/** Ids of the points inside a drawn shape. */
export function idsInPolygon(
  points: { id: string; latitude: number; longitude: number }[],
  polygon: LatLngTuple[],
): string[] {
  return points.filter((p) => pointInPolygon(p, polygon)).map((p) => p.id);
}

/** One delivery's place on the map: its group (null when it isn't in
 * one) and its stop number there. */
export interface PinMember {
  delivery: Delivery;
  route: Route | null;
  order: number | null;
}

/** Every delivery at one spot on the map. */
export interface PinStack {
  key: string;
  latitude: number;
  longitude: number;
  members: PinMember[];
}

/** Rounded to about a meter: deliveries this close share a building. */
export function locationKey(d: { latitude: number; longitude: number }) {
  return `${d.latitude.toFixed(5)},${d.longitude.toFixed(5)}`;
}

/**
 * Gathers deliveries into one pin per location, so two deliveries at the
 * same address show as one pin marked "2" rather than one hiding the other.
 * Nothing about their groups changes: each member keeps its own.
 */
export function stackPins(routes: Route[], unassigned: Delivery[]): PinStack[] {
  const stacks = new Map<string, PinStack>();
  function add(member: PinMember) {
    const key = locationKey(member.delivery);
    const stack = stacks.get(key) ?? {
      key,
      latitude: member.delivery.latitude,
      longitude: member.delivery.longitude,
      members: [],
    };
    stack.members.push(member);
    stacks.set(key, stack);
  }
  for (const route of routes) {
    for (const stop of route.stops) {
      add({ delivery: stop.delivery, route, order: stop.order });
    }
  }
  for (const delivery of unassigned) {
    add({ delivery, route: null, order: null });
  }
  return [...stacks.values()];
}
