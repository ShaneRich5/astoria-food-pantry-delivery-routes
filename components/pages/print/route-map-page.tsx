import type { Pantry, Route } from "@/lib/types";

export type MapImageState =
  | { status: "loading" }
  | { status: "ready"; url: string }
  | { status: "error"; error: string };

interface RouteMapPageProps {
  route: Route;
  pantry: Pantry;
  mapImage: MapImageState;
}

function formatSummary(route: Route): string | null {
  if (!route.geometry) return null;
  const miles = route.geometry.distanceMeters / 1609.344;
  const minutes = Math.round(route.geometry.durationSeconds / 60);
  return `${miles.toFixed(1)} mi · about ${minutes} min ${route.type === "bike" ? "by bike" : "walking"}`;
}

export function RouteMapPage({ route, pantry, mapImage }: RouteMapPageProps) {
  const summary = formatSummary(route);

  return (
    <section className="print-page flex flex-col gap-4">
      <header className="border-b-4 pb-3" style={{ borderColor: route.color }}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-3xl font-bold">{route.name}</h2>
          <span
            className="rounded px-3 py-1 text-sm font-semibold uppercase text-white"
            style={{ backgroundColor: route.color }}
          >
            {route.type === "bike" ? "Bike" : "Walk"} · {route.stops.length}{" "}
            stop{route.stops.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mt-2 text-sm">
          <strong>Start and return:</strong> {pantry.name}, {pantry.address}
        </p>
        {summary && <p className="text-sm text-zinc-600">{summary}</p>}
      </header>

      <div className="flex aspect-[5/4] w-full items-center justify-center overflow-hidden rounded border border-zinc-300 bg-zinc-50">
        {mapImage.status === "ready" && (
          // eslint-disable-next-line @next/next/no-img-element -- blob URL; next/image can't optimize it
          <img
            src={mapImage.url}
            alt={`Map of ${route.name}`}
            className="h-full w-full object-cover"
          />
        )}
        {mapImage.status === "loading" && (
          <span className="text-sm text-zinc-500">Loading map…</span>
        )}
        {mapImage.status === "error" && (
          <span className="px-6 text-center text-sm text-zinc-500">
            Map unavailable ({mapImage.error}). Use the stop list below.
          </span>
        )}
      </div>

      <ol className="space-y-1 text-base">
        {route.stops.map((stop) => (
          <li key={stop.delivery.id} className="flex gap-3">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: route.color }}
            >
              {stop.order}
            </span>
            <span>
              <strong>{stop.delivery.address || "No address"}</strong>
              {stop.delivery.recipientName && (
                <span className="text-zinc-600">
                  {" "}
                  · {stop.delivery.recipientName}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-auto text-[10px] text-zinc-400">
        Map: Powered by Geoapify · © OpenStreetMap contributors. Contact details
        are on the back.
      </p>
    </section>
  );
}
