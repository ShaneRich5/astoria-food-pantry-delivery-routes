import {
  geocodeAddress,
  isGeocodingConfigured,
} from "@/lib/geocoding/geoapify";
import { createRateLimiter, guardRequest } from "@/lib/api/guard";

/** Longer than any real street address; keeps the upstream query small. */
const MAX_ADDRESS_LENGTH = 300;

const NO_STORE = { "Cache-Control": "no-store" };

/** A CSV import looks up each address without coordinates one by one, so
 * this leaves room for a long list in a minute. */
const limiter = createRateLimiter({ limit: 240, windowMs: 60_000 });

/**
 * Looks up one address near the pantry, for moving a pin to match an edited
 * address. POST /api/geocode with { "address": "…" }.
 *
 * The address travels in the body rather than the query string so it isn't
 * written to request logs or kept in browser history.
 */
export async function POST(request: Request) {
  const refused = guardRequest(request, limiter);
  if (refused) return refused;

  const body: unknown = await request.json().catch(() => null);
  const raw =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).address
      : undefined;
  const address = typeof raw === "string" ? raw.trim() : "";
  if (!address || address.length > MAX_ADDRESS_LENGTH) {
    return Response.json(
      {
        error: `address is required (at most ${MAX_ADDRESS_LENGTH} characters)`,
      },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!isGeocodingConfigured()) {
    return Response.json(
      { error: "Address lookup isn't set up (GEOAPIFY_API_KEY)." },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    return Response.json(await geocodeAddress(address), { headers: NO_STORE });
  } catch (error) {
    // Log the detail server-side without the address; show a generic message.
    console.error(
      "Address lookup failed:",
      error instanceof Error ? error.message : error,
    );
    return Response.json(
      { error: "The address lookup service didn't answer. Try again." },
      { status: 502, headers: NO_STORE },
    );
  }
}
