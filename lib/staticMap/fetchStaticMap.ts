import { PANTRY_COLOR } from "@/lib/colors";
import type { Pantry, Route } from "@/lib/types";

export type StaticMapResult =
  { ok: true; url: string } | { ok: false; error: string };

/** Client-side call to the /api/static-map proxy. Returns an object URL for the PNG. */
export async function fetchStaticMap(
  pantry: Pantry,
  route: Route,
): Promise<StaticMapResult> {
  const path: [number, number][] = route.geometry?.path ?? [
    [pantry.latitude, pantry.longitude],
    ...route.stops.map(
      (s) => [s.delivery.latitude, s.delivery.longitude] as [number, number],
    ),
  ];

  // The pantry goes first, under the stops: its pin is big enough to show
  // around a stop next to it, and a printed sheet can't hide a stop number.
  const markers = [
    {
      latitude: pantry.latitude,
      longitude: pantry.longitude,
      label: "P",
      color: PANTRY_COLOR,
      pantry: true,
    },
    ...route.stops.map((s) => ({
      latitude: s.delivery.latitude,
      longitude: s.delivery.longitude,
      label: String(s.order),
      color: route.color,
    })),
  ];

  try {
    const response = await fetch("/api/static-map", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ color: route.color, markers, path }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      return { ok: false, error: body?.error ?? `HTTP ${response.status}` };
    }
    return { ok: true, url: URL.createObjectURL(await response.blob()) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Network error",
    };
  }
}
