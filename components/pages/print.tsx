"use client";

import { PreviewHeader } from "@/components/planner-header";
import { Icon } from "@/components/pantry-icons";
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
      <div className="planner-shell">
        <PreviewHeader
          title="Print map sheets"
          description="No routes to print yet. Pick a few deliveries and create a group in the planner first."
        />
      </div>
    );
  }

  const loadingCount = Object.values(mapImages).filter(
    (m) => m.status === "loading",
  ).length;

  return (
    <div className="planner-shell flex flex-1 flex-col">
      <PreviewHeader
        title="Print map sheets"
        description={`${routes.length} route${routes.length === 1 ? "" : "s"} · ${routes.length * 2} pages. Print double-sided in landscape and flip on the short edge.`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Link href="/print/routes" className="plan-button">
            <Icon name="review" size={18} />
            Route sheets
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={loadingCount > 0}
            className="plan-button primary"
          >
            <Icon name="printer" size={18} />
            {loadingCount > 0 ? `Loading maps (${loadingCount})…` : "Print"}
          </button>
        </div>
      </PreviewHeader>

      <div className="sheet-scroll flex flex-1 flex-col gap-6 pb-6 print:block print:bg-white print:p-0">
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
