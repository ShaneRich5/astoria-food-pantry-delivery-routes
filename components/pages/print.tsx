"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RouteDetailTablePage } from "@/components/pages/print/route-detail-table-page";
import {
  RouteMapPage,
  type MapImageState,
} from "@/components/pages/print/route-map-page";
import { fetchStaticMap } from "@/lib/staticMap/fetchStaticMap";
import { getStorageAdapter } from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Route } from "@/lib/types";

export function Print() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [ready, setReady] = useState(false);
  const [mapImages, setMapImages] = useState<Record<string, MapImageState>>({});

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    async function init() {
      const state = await getStorageAdapter().load();
      if (cancelled) return;
      const printable = (state?.routes ?? []).filter((r) => r.stops.length);
      setRoutes(printable);
      setMapImages(
        Object.fromEntries(
          printable.map((r) => [r.id, { status: "loading" } as const]),
        ),
      );
      setReady(true);

      // Sequential to stay well under the static map provider's rate limit.
      for (const route of printable) {
        const result = await fetchStaticMap(PANTRY, route);
        if (result.ok) objectUrls.push(result.url);
        if (cancelled) return;
        setMapImages((prev) => ({
          ...prev,
          [route.id]: result.ok
            ? { status: "ready", url: result.url }
            : { status: "error", error: result.error },
        }));
      }
    }

    void init();
    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (routes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-sm text-zinc-500">
        <p>No routes to print. Generate routes on the home page first.</p>
        <Link href="/" className="text-zinc-900 underline">
          Back to planner
        </Link>
      </div>
    );
  }

  const loadingCount = Object.values(mapImages).filter(
    (m) => m.status === "loading",
  ).length;

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3 print:hidden">
        <div>
          <h1 className="text-lg font-semibold">Print Route Sheets</h1>
          <p className="text-xs text-zinc-500">
            {routes.length} route{routes.length === 1 ? "" : "s"} ·{" "}
            {routes.length * 2} pages. Landscape. Print double-sided (flip on
            short edge).
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/"
            className="rounded border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50"
          >
            Back
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={loadingCount > 0}
            className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {loadingCount > 0 ? `Loading maps (${loadingCount})…` : "Print"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center gap-6 bg-zinc-100 p-6 print:block print:bg-white print:p-0">
        {routes.map((route) => (
          <div key={route.id} className="contents">
            <div className="print-sheet">
              <RouteMapPage
                route={route}
                pantry={PANTRY}
                mapImage={mapImages[route.id] ?? { status: "loading" }}
              />
            </div>
            <div className="print-sheet">
              <RouteDetailTablePage route={route} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
