"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RouteSheetView } from "@/components/route-sheet-view";
import { buildRouteSheets } from "@/lib/route-sheet";
import { stopSignature } from "@/lib/routing/geometryCache";
import { getStorageAdapter } from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Route } from "@/lib/types";

const RouteSheetMap = dynamic(
  () => import("@/components/route-sheet-map").then((m) => m.RouteSheetMap),
  { ssr: false },
);

/** Query parameter holding the one route to print; only ever a route id. */
export const ROUTE_PARAM = "route";

/**
 * Print preview of route sheets for one group or all of them, laid out for
 * US Letter portrait. Reads the saved plan from this browser, so it always
 * matches the planner's current groups and stop order.
 */
export function PrintRoutes() {
  const router = useRouter();
  const pathname = usePathname();
  const routeId = useSearchParams().get(ROUTE_PARAM);
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [dateLabel, setDateLabel] = useState("");
  const [readyMaps, setReadyMaps] = useState<Record<string, boolean>>({});
  const mapReady = useCallback(
    (id: string) =>
      setReadyMaps((previous) =>
        previous[id] ? previous : { ...previous, [id]: true },
      ),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const state = await getStorageAdapter().load();
      if (cancelled) return;
      setRoutes(state?.routes ?? []);
      setDateLabel(
        `Printed ${new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`,
      );
    }
    void load();
    // Keep the preview in step with edits made in the planner's tab.
    const onStorage = () => void load();
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const allSheets = useMemo(
    () => buildRouteSheets(routes ?? [], PANTRY),
    [routes],
  );
  const sheets = routeId
    ? allSheets.filter((s) => s.id === routeId)
    : allSheets;

  const pendingMaps = sheets.filter((s) => {
    const route = routes?.find((r) => r.id === s.id);
    return !route || !readyMaps[`${route.id}:${stopSignature(route)}`];
  }).length;

  function selectRoute(id: string) {
    const params = new URLSearchParams();
    if (id) params.set(ROUTE_PARAM, id);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  if (routes === null) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (allSheets.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-sm text-zinc-600">
        <p>No routes to print yet. Make routes in the planner first.</p>
        <Link href="/" className="text-zinc-900 underline">
          Back to planner
        </Link>
      </div>
    );
  }

  const pagesNote =
    sheets.length > 1
      ? "Each route starts on a new page."
      : "Long routes continue on the next page.";

  return (
    <div className="route-sheets flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-6 py-3 print:hidden">
        <div>
          <h1 className="text-lg font-semibold">Print route sheets</h1>
          <p className="text-xs text-zinc-500">
            US Letter, portrait. Black and white is fine. {pagesNote}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            Routes
            <select
              value={sheets.length ? (routeId ?? "") : ""}
              onChange={(e) => selectRoute(e.target.value)}
              className="rounded border border-zinc-300 px-2 py-2 text-sm"
            >
              <option value="">All routes ({allSheets.length})</option>
              {allSheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.stopCount})
                </option>
              ))}
            </select>
          </label>
          <Link
            href="/print"
            title="The landscape map-and-contacts sheets"
            className="text-sm text-zinc-700 underline"
          >
            Map sheets
          </Link>
          <Link
            href="/"
            className="rounded border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50"
          >
            Back
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={sheets.length === 0 || pendingMaps > 0}
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {pendingMaps > 0 ? "Loading maps…" : "Print"}
          </button>
        </div>
      </header>

      {sheets.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-sm text-zinc-600">
          <p>That route isn&apos;t in the plan anymore.</p>
          <button
            type="button"
            onClick={() => selectRoute("")}
            className="text-zinc-900 underline"
          >
            Show all routes
          </button>
        </div>
      ) : (
        <div className="route-sheets-preview flex flex-1 flex-col items-center gap-6 bg-zinc-100 p-6">
          {sheets.map((sheet) => (
            <RouteSheetView
              key={sheet.id}
              sheet={sheet}
              dateLabel={dateLabel}
              map={
                <RouteSheetMap
                  key={stopSignature(routes.find((r) => r.id === sheet.id)!)}
                  route={routes.find((r) => r.id === sheet.id)!}
                  pantry={PANTRY}
                  onReady={mapReady}
                />
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
