import { ROUTE_TYPE_LABEL } from "@/lib/routeNames";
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

function formatDistance(meters: number): string {
  const miles = (meters / 1609.344).toFixed(1);
  return `${miles} ${Number(miles) <= 1 ? "mile" : "miles"}`;
}

function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest
    ? `${Math.floor(minutes / 60)} hr ${rest} min`
    : `${minutes / 60} hr`;
}

export function RouteMapPage({ route, pantry, mapImage }: RouteMapPageProps) {
  const mode = ROUTE_TYPE_LABEL[route.type];
  const lastStop = route.stops.at(-1);
  const destination =
    lastStop?.delivery.address || `stop ${route.stops.length}`;
  const distance = route.geometry
    ? formatDistance(route.geometry.distanceMeters)
    : null;
  const duration = route.geometry
    ? formatDuration(route.geometry.durationSeconds)
    : null;

  return (
    <section className="print-page flex flex-col gap-3">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h2 className="text-lg font-medium leading-snug">
            {pantry.name}, {pantry.address} to {destination}
          </h2>
          <p className="mt-1 text-sm text-zinc-600">{route.name}</p>
        </div>
        {distance && duration && (
          <p className="shrink-0 text-lg">
            {mode} {distance}, {duration}
          </p>
        )}
      </header>

      <div className="flex aspect-[2/1] w-full items-center justify-center overflow-hidden rounded border border-zinc-300 bg-zinc-50">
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
            Map unavailable ({mapImage.error}). Use the stop list on the back.
          </span>
        )}
      </div>

      <footer className="flex items-end justify-between gap-6">
        <div
          className="flex min-w-[20rem] items-start justify-between gap-6 border-l-4 py-1 pl-4"
          style={{ borderColor: route.color }}
        >
          <span className="text-lg">
            {mode} · {route.stops.length} stop
            {route.stops.length === 1 ? "" : "s"}
          </span>
          {distance && duration && (
            <span className="text-right">
              <span className="block text-lg">{duration}</span>
              <span className="block text-sm text-zinc-600">{distance}</span>
            </span>
          )}
        </div>
        <p className="text-[10px] text-zinc-600 print:text-zinc-400">
          Map: Powered by Geoapify · © OpenStreetMap contributors. Start at the
          house pin (the pantry). Stop numbers match the table on the back.
        </p>
      </footer>
    </section>
  );
}
