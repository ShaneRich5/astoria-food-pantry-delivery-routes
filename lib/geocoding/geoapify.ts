import { PANTRY } from "@/lib/types";

const GEOCODE_URL = "https://api.geoapify.com/v1/geocode/search";
/** Addresses don't move. A month-long cache keeps repeat sheet loads off the
 * free tier's daily quota; only 200 responses are ever cached. */
const CACHE_SECONDS = 60 * 60 * 24 * 30;
/** Ignore matches farther than this from the pantry (about 9 miles). */
const SEARCH_RADIUS_METERS = 15_000;

export type GeocodeResult =
  | {
      status: "found";
      latitude: number;
      longitude: number;
      /** False when only the street (or a low-confidence building) matched,
       * so the pin may sit a few doors from the actual address. */
      precise: boolean;
      /** Geoapify's formatted version of what it matched. */
      matched: string;
    }
  | { status: "not_found" };

interface GeoapifyResponse {
  results?: {
    lat: number;
    lon: number;
    formatted: string;
    result_type: string;
    rank?: { confidence?: number };
  }[];
}

export function isGeocodingConfigured(): boolean {
  return Boolean(process.env.GEOAPIFY_API_KEY);
}

/**
 * Looks up an address near the pantry. Server-side only — reads
 * GEOAPIFY_API_KEY directly, never import this from a "use client" file.
 */
export async function geocodeAddress(address: string): Promise<GeocodeResult> {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) {
    throw new Error("GEOAPIFY_API_KEY is not configured");
  }

  const url = new URL(GEOCODE_URL);
  url.searchParams.set("text", address.replace(/\s+/g, " ").trim());
  url.searchParams.set(
    "filter",
    `circle:${PANTRY.longitude},${PANTRY.latitude},${SEARCH_RADIUS_METERS}`,
  );
  url.searchParams.set(
    "bias",
    `proximity:${PANTRY.longitude},${PANTRY.latitude}`,
  );
  url.searchParams.set("limit", "1");
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", apiKey);

  const response = await fetch(url, { next: { revalidate: CACHE_SECONDS } });
  if (!response.ok) {
    throw new Error(`Geoapify geocoding failed (${response.status})`);
  }

  const match = ((await response.json()) as GeoapifyResponse).results?.[0];
  // When Geoapify can't find an address it still returns *something* nearby —
  // a bike dock, a park — sometimes with confidence 1. Only a building- or
  // street-level match actually points at the address that was asked for.
  if (
    !match ||
    (match.result_type !== "building" && match.result_type !== "street")
  ) {
    return { status: "not_found" };
  }

  return {
    status: "found",
    latitude: match.lat,
    longitude: match.lon,
    precise:
      match.result_type === "building" && (match.rank?.confidence ?? 0) >= 0.8,
    matched: match.formatted,
  };
}
