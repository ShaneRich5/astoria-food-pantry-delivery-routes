import {
  buildGeoapifyBody,
  type StaticMapMarker,
  type StaticMapRequest,
} from "@/lib/staticMap/geoapify";
import { createRateLimiter, guardRequest } from "@/lib/api/guard";

const GEOAPIFY_URL = "https://maps.geoapify.com/v1/staticmap";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** One image per group on the map sheets page. */
const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

function isMarker(value: unknown): value is StaticMapMarker {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.latitude === "number" &&
    typeof m.longitude === "number" &&
    typeof m.label === "string" &&
    m.label.length <= 3 &&
    typeof m.color === "string" &&
    HEX_COLOR.test(m.color) &&
    (m.pantry === undefined || typeof m.pantry === "boolean")
  );
}

function isLatLng(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  );
}

function parseRequest(body: unknown): StaticMapRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.color !== "string" || !HEX_COLOR.test(b.color)) return null;
  if (
    !Array.isArray(b.markers) ||
    b.markers.length === 0 ||
    b.markers.length > 25 ||
    !b.markers.every(isMarker)
  ) {
    return null;
  }
  if (
    !Array.isArray(b.path) ||
    b.path.length < 2 ||
    b.path.length > 20000 ||
    !b.path.every(isLatLng)
  ) {
    return null;
  }
  return {
    color: b.color,
    markers: b.markers,
    path: b.path,
    width: 900,
    height: 450,
  };
}

export async function POST(request: Request) {
  const refused = guardRequest(request, limiter);
  if (refused) return refused;

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GEOAPIFY_API_KEY is not configured" },
      { status: 503 },
    );
  }

  const parsed = parseRequest(await request.json().catch(() => null));
  if (!parsed) {
    return Response.json(
      { error: "Invalid static map request" },
      { status: 400 },
    );
  }

  const upstream = await fetch(
    `${GEOAPIFY_URL}?apiKey=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildGeoapifyBody(parsed)),
    },
  );

  if (!upstream.ok) {
    return Response.json(
      { error: `Geoapify request failed (${upstream.status})` },
      { status: 502 },
    );
  }

  return new Response(await upstream.arrayBuffer(), {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "image/png",
      "Cache-Control": "no-store",
    },
  });
}
