import type { Route } from "@/lib/types";

interface RouteDetailGridPageProps {
  route: Route;
}

export function RouteDetailGridPage({ route }: RouteDetailGridPageProps) {
  return (
    <section className="print-page flex flex-col gap-4">
      <header
        className="flex items-baseline justify-between border-b-2 pb-2"
        style={{ borderColor: route.color }}
      >
        <h2 className="text-xl font-bold">{route.name} · Contacts</h2>
        <span className="text-sm text-zinc-500">
          {route.stops.length} stop{route.stops.length === 1 ? "" : "s"}
        </span>
      </header>

      <div className="grid grid-cols-2 gap-3">
        {route.stops.map((stop) => {
          const d = stop.delivery;
          return (
            <article
              key={d.id}
              className="break-inside-avoid rounded border border-zinc-300 p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: route.color }}
                >
                  {stop.order}
                </span>
                <h3 className="text-lg font-semibold leading-tight">
                  {d.recipientName || "Unnamed recipient"}
                </h3>
              </div>

              {d.phone ? (
                <p className="mt-2 text-xl font-bold tracking-wide">
                  <a href={`tel:${d.phone}`}>{d.phone}</a>
                </p>
              ) : (
                <p className="mt-2 text-sm text-zinc-400">No phone on file</p>
              )}

              <p className="mt-1 text-sm">{d.address || "No address"}</p>

              {d.language && (
                <p className="mt-2 text-sm">
                  <span className="font-semibold">Language:</span> {d.language}
                </p>
              )}
              {d.deliveryInstructions && (
                <p className="mt-2 rounded bg-zinc-100 px-2 py-1 text-sm">
                  <span className="font-semibold">Instructions:</span>{" "}
                  {d.deliveryInstructions}
                </p>
              )}
              {d.notes && (
                <p className="mt-2 text-sm text-zinc-700">
                  <span className="font-semibold">Notes:</span> {d.notes}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
