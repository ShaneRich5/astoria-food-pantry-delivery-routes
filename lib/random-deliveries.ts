import type { Delivery } from "./types";
import { PANTRY } from "./types";

export interface RandomDeliveriesOptions {
  /** How many deliveries to generate. */
  count: number;
  /** Max straight-line distance from the pantry, in miles. Default 4. */
  maxRadiusMiles?: number;
  /**
   * Deterministic seed for the addresses/attributes and their scatter
   * pattern. Same seed + count + radius reproduces the same set — useful
   * for comparing route generation runs. Omit for a different set each
   * time.
   */
  seed?: number;
}

const FIRST_NAMES = [
  "Maria",
  "James",
  "Fatima",
  "Robert",
  "Elena",
  "David",
  "Ana",
  "Michael",
  "Yuki",
  "Patricia",
  "Ahmed",
  "Susan",
  "Carlos",
  "Linda",
  "George",
  "Wei",
  "Olga",
  "Samuel",
  "Priya",
  "Marco",
];

const LAST_NAMES = [
  "Garcia",
  "O'Brien",
  "Hassan",
  "Chen",
  "Popov",
  "Kim",
  "Rodriguez",
  "Torres",
  "Tanaka",
  "Walsh",
  "Ibrahim",
  "Lee",
  "Mendez",
  "Nguyen",
  "Papadopoulos",
  "Zhang",
  "Ivanova",
  "Cohen",
  "Patel",
  "Rossi",
];

/** Streets roughly within the Astoria/LIC numbered grid. */
const STREETS = [
  "31st St",
  "23rd Ave",
  "Steinway St",
  "Broadway",
  "35th Ave",
  "34th Ave",
  "30th Ave",
  "30th Rd",
  "Ditmars Blvd",
  "21st St",
  "Crescent St",
  "41st Ave",
  "12th St",
  "36th Ave",
  "20th Ave",
  "29th St",
  "44th Dr",
];

const ZIPS = ["11101", "11102", "11103", "11105", "11106"];

const LANGUAGES = [
  "Spanish",
  "Arabic",
  "Russian",
  "Japanese",
  "Greek",
  "Mandarin",
  "Bengali",
  "Korean",
  "French",
];

const DELIVERY_INSTRUCTIONS = [
  "Ring bell twice",
  "Leave with doorman",
  "Call upon arrival",
  "Use side entrance",
  "Leave at door",
  "Buzzer is broken, call on arrival",
];

const NOTES = [
  "Prefers halal-only items when available",
  "Uses a walker, avoid stairs if possible",
  "Has a large dog, knock don't ring",
  "Elderly, may take a while to answer",
  "Household of 5",
];

/** Deterministic PRNG (mulberry32) so a seed reproduces the same output. */
function createRng(seed: number): () => number {
  let state = seed | 0;
  return function rng() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/**
 * A unique id, distinct from calls made in the same millisecond (two clicks
 * of "Add random deliveries" in quick succession, for instance).
 */
function uniqueId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** True with the given probability (0–1). */
function chance(rng: () => number, probability: number): boolean {
  return rng() < probability;
}

/**
 * Roughly the land the pantry serves: Astoria, Long Island City and
 * Sunnyside, kept back from the shoreline. A plain circle around the
 * pantry reaches the East River, Randall's and Wards Islands, Rikers,
 * LaGuardia and Manhattan, none of which get deliveries. Clockwise from
 * Hallets Point, as [latitude, longitude].
 */
const SERVICE_AREA: [number, number][] = [
  [40.772, -73.93],
  [40.777, -73.921],
  [40.779, -73.913],
  [40.7785, -73.9],
  [40.772, -73.89],
  [40.752, -73.89],
  [40.74, -73.905],
  [40.739, -73.945],
  [40.743, -73.956],
  [40.756, -73.944],
  [40.764, -73.938],
  [40.769, -73.9345],
];

/** Ray casting: is the point inside the polygon? */
function inPolygon(
  point: { latitude: number; longitude: number },
  polygon: [number, number][],
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lngI] = polygon[i];
    const [latJ, lngJ] = polygon[j];
    const crosses =
      lngI > point.longitude !== lngJ > point.longitude &&
      point.latitude <
        ((latJ - latI) * (point.longitude - lngI)) / (lngJ - lngI) + latI;
    if (crosses) inside = !inside;
  }
  return inside;
}

// Enough tries that a tiny radius still finds land; past this, the last
// candidate is used rather than looping forever.
const MAX_SAMPLE_ATTEMPTS = 200;

/**
 * A random point within `radiusMiles` of the pantry and inside
 * SERVICE_AREA, sampled uniformly by area (not by radius, which would
 * over-cluster points near the center).
 */
function randomPointInServiceArea(
  rng: () => number,
  radiusMiles: number,
): { latitude: number; longitude: number } {
  let point = randomPointNear(rng, radiusMiles);
  for (
    let attempt = 1;
    attempt < MAX_SAMPLE_ATTEMPTS && !inPolygon(point, SERVICE_AREA);
    attempt++
  ) {
    point = randomPointNear(rng, radiusMiles);
  }
  return point;
}

/** A random point within `radiusMiles` of the pantry, uniform by area. */
function randomPointNear(
  rng: () => number,
  radiusMiles: number,
): { latitude: number; longitude: number } {
  const MILES_PER_DEGREE_LAT = 69;
  const milesPerDegreeLng =
    MILES_PER_DEGREE_LAT * Math.cos((PANTRY.latitude * Math.PI) / 180);

  const distance = radiusMiles * Math.sqrt(rng());
  const angle = rng() * 2 * Math.PI;
  const dLatMiles = distance * Math.cos(angle);
  const dLngMiles = distance * Math.sin(angle);

  return {
    latitude: PANTRY.latitude + dLatMiles / MILES_PER_DEGREE_LAT,
    longitude: PANTRY.longitude + dLngMiles / milesPerDegreeLng,
  };
}

/**
 * Generate randomized deliveries scattered around the pantry, for testing.
 * They stay on land in the area the pantry serves (see SERVICE_AREA).
 */
export function generateRandomDeliveries({
  count,
  maxRadiusMiles = 4,
  seed = Date.now(),
}: RandomDeliveriesOptions): Delivery[] {
  const rng = createRng(seed);

  return Array.from({ length: count }, () => {
    const { latitude, longitude } = randomPointInServiceArea(
      rng,
      maxRadiusMiles,
    );
    const houseNumber = Math.floor(rng() * 40) + 10;
    const unit = Math.floor(rng() * 90) + 1;
    const borough = chance(rng, 0.15) ? "Long Island City" : "Astoria";

    const delivery: Delivery = {
      id: uniqueId("random"),
      recipientName: `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`,
      address: `${houseNumber}-${unit} ${pick(rng, STREETS)}, ${borough}, NY ${pick(rng, ZIPS)}`,
      latitude,
      longitude,
    };
    if (chance(rng, 0.6)) {
      delivery.phone = `718-555-${String(Math.floor(rng() * 10000)).padStart(4, "0")}`;
    }
    if (chance(rng, 0.3)) {
      delivery.language = pick(rng, LANGUAGES);
    }
    if (chance(rng, 0.2)) {
      delivery.deliveryInstructions = pick(rng, DELIVERY_INSTRUCTIONS);
    }
    if (chance(rng, 0.15)) {
      delivery.notes = pick(rng, NOTES);
    }
    return delivery;
  });
}
