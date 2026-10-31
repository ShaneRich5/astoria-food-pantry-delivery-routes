import {
  geocodeAddress,
  isGeocodingConfigured,
} from "@/lib/geocoding/geoapify";

/** Looks up one address near the pantry, for moving a pin to match an
 * edited address. GET /api/geocode?address=… */
export async function GET(request: Request) {
  const address = new URL(request.url).searchParams.get("address")?.trim();
  if (!address) {
    return Response.json({ error: "address is required" }, { status: 400 });
  }
  if (!isGeocodingConfigured()) {
    return Response.json(
      { error: "Address lookup isn't set up (GEOAPIFY_API_KEY)." },
      { status: 503 },
    );
  }

  try {
    return Response.json(await geocodeAddress(address));
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Lookup failed" },
      { status: 502 },
    );
  }
}
