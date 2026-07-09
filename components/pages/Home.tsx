"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DeliveryTable } from "@/components/DeliveryTable";
import type { DragPayload } from "@/components/RouteCard";
import { RoutePanel } from "@/components/RoutePanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { UnassignedPanel } from "@/components/UnassignedPanel";
import {
  applyDeliveryUpdate,
  createDeliveryAt,
  createEmptyDelivery,
  removeDelivery,
} from "@/lib/deliveries";
import { BIKE_MAX_STOPS } from "@/lib/grouping";
import { generateRoutes, buildTypeOverridesFromRoutes } from "@/lib/routing";
import {
  changeRouteType,
  createRoute,
  moveDeliveryBetweenGroups,
  UNASSIGNED_ROUTE_ID,
} from "@/lib/routeEdits";
import {
  getDefaultPlannerState,
  loadPlannerState,
  savePlannerState,
} from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Delivery, Route, RouteType, Settings } from "@/lib/types";
import { loadDeliveries, saveRoutes } from "@/services/googleSheets";

const Map = dynamic(() => import("@/components/Map").then((m) => m.Map), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500">
      Loading map…
    </div>
  ),
});

export function Home() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [unassigned, setUnassigned] = useState<Delivery[]>([]);
  const [settings, setSettings] = useState<Settings>(
    getDefaultPlannerState().settings,
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const saved = loadPlannerState();
      const data = await loadDeliveries();
      if (cancelled) return;

      if (saved) {
        setDeliveries(saved.deliveries.length > 0 ? saved.deliveries : data);
        setRoutes(saved.routes);
        setUnassigned(saved.unassigned);
        setSettings(saved.settings);
      } else {
        setDeliveries(data);
      }
      setLoading(false);
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(
    (
      next: Partial<{
        deliveries: Delivery[];
        routes: Route[];
        unassigned: Delivery[];
        settings: Settings;
      }>,
    ) => {
      savePlannerState({
        deliveries: next.deliveries ?? deliveries,
        routes: next.routes ?? routes,
        unassigned: next.unassigned ?? unassigned,
        settings: next.settings ?? settings,
      });
    },
    [deliveries, routes, unassigned, settings],
  );

  function handleGenerate() {
    const isRecompute = routes.length > 0;
    if (isRecompute) {
      const confirmed = window.confirm(
        "Recompute routes from the current delivery locations? Manual route changes will be replaced.",
      );
      if (!confirmed) return;
    }

    setGenerating(true);
    setStatus(null);
    const plan = generateRoutes(deliveries, settings, PANTRY, {
      includeAllDeliveries: isRecompute,
      typeOverrides: isRecompute
        ? buildTypeOverridesFromRoutes(routes)
        : undefined,
    });
    setRoutes(plan.routes);
    setUnassigned(plan.unassigned);
    setSelectedRouteId(null);
    persist({ routes: plan.routes, unassigned: plan.unassigned });
    setGenerating(false);
    const verb = isRecompute ? "Recomputed" : "Generated";
    const assignedCount = deliveries.length - plan.unassigned.length;
    setStatus(
      isRecompute
        ? `${verb} ${plan.routes.length} routes — all ${assignedCount} deliveries assigned.`
        : `${verb} ${plan.routes.length} routes from ${assignedCount} deliveries (${plan.unassigned.length} unassigned).`,
    );
  }

  async function handleSave() {
    setSaving(true);
    setStatus(null);
    try {
      await saveRoutes(routes);
      persist({});
      setStatus("Routes saved to Google Sheets.");
    } catch {
      setStatus("Failed to save routes.");
    } finally {
      setSaving(false);
    }
  }

  function handleMoveDelivery(
    payload: DragPayload,
    toRouteId: string,
    toIndex: number,
  ) {
    const result = moveDeliveryBetweenGroups(
      routes,
      unassigned,
      payload.fromRouteId,
      payload.fromIndex,
      toRouteId,
      toIndex,
    );
    setRoutes(result.routes);
    setUnassigned(result.unassigned);
    persist({ routes: result.routes, unassigned: result.unassigned });
  }

  function handleReorderStop(
    routeId: string,
    fromIndex: number,
    toIndex: number,
  ) {
    handleMoveDelivery(
      { deliveryId: "", fromRouteId: routeId, fromIndex },
      routeId,
      toIndex,
    );
  }

  function handleRenameRoute(routeId: string, name: string) {
    const nextRoutes = routes.map((r) =>
      r.id === routeId ? { ...r, name } : r,
    );
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
  }

  function handleChangeRouteType(routeId: string, newType: RouteType) {
    const route = routes.find((r) => r.id === routeId);
    const nextRoutes = changeRouteType(routes, routeId, newType);
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
    if (newType === "bike" && route && route.stops.length > BIKE_MAX_STOPS) {
      setStatus(
        `Created ${Math.ceil(route.stops.length / BIKE_MAX_STOPS)} bike routes (max ${BIKE_MAX_STOPS} bags each).`,
      );
    }
  }

  function handleAddRoute(type: RouteType) {
    const route = createRoute(routes, type);
    const nextRoutes = [...routes, route];
    setRoutes(nextRoutes);
    setSelectedRouteId(route.id);
    persist({ routes: nextRoutes });
  }

  function handleUpdateDelivery(updated: Delivery) {
    const next = applyDeliveryUpdate(
      deliveries,
      routes,
      unassigned,
      updated,
    );
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    persist(next);
  }

  function handleAddDelivery() {
    const delivery = createEmptyDelivery();
    addDelivery(delivery);
  }

  function handleAddDeliveryAt(latitude: number, longitude: number) {
    const delivery = createDeliveryAt(latitude, longitude);
    addDelivery(delivery);
    setStatus("Added delivery — fill in details in the table below.");
  }

  function addDelivery(delivery: Delivery) {
    const nextDeliveries = [...deliveries, delivery];
    const nextUnassigned = [...unassigned, delivery];
    setDeliveries(nextDeliveries);
    setUnassigned(nextUnassigned);
    persist({ deliveries: nextDeliveries, unassigned: nextUnassigned });
  }

  function handleRemoveDelivery(deliveryId: string) {
    const next = removeDelivery(deliveries, routes, unassigned, deliveryId);
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    persist(next);
  }

  function handleSettingsChange(next: Settings) {
    setSettings(next);
    persist({ settings: next });
  }

  const showUnassigned =
    unassigned.length > 0 || routes.length > 0;

  const hasRoutes = routes.length > 0;
  const generateLabel = generating
    ? hasRoutes
      ? "Recomputing…"
      : "Generating…"
    : hasRoutes
      ? "Recompute Routes"
      : "Generate Routes";

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading deliveries…
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
        <div>
          <h1 className="text-lg font-semibold">Astoria Food Pantry</h1>
          <p className="text-sm text-zinc-500">Delivery Route Planner</p>
        </div>
        <div className="flex items-center gap-3">
          {routes.length > 0 && (
            <Link
              href="/print"
              className="rounded border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50"
            >
              Print Routes
            </Link>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={routes.length === 0 || saving}
            className="rounded border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save to Sheets"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4 lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto lg:w-96">
          <SettingsPanel settings={settings} onChange={handleSettingsChange} />

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || deliveries.length === 0}
            className="w-full rounded bg-zinc-900 px-4 py-3 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {generateLabel}
          </button>
          {hasRoutes && (
            <p className="text-center text-xs text-zinc-500">
              Rebalances all deliveries using current walk/bike assignments.
              Bike routes are limited to 2 bags.
            </p>
          )}

          {status && (
            <p className="text-center text-xs text-zinc-500">{status}</p>
          )}

          {showUnassigned && (
            <UnassignedPanel
              deliveries={unassigned}
              onDrop={(payload, toIndex) =>
                handleMoveDelivery(payload, UNASSIGNED_ROUTE_ID, toIndex)
              }
            />
          )}

          <RoutePanel
            routes={routes}
            selectedRouteId={selectedRouteId}
            onSelectRoute={setSelectedRouteId}
            onRenameRoute={handleRenameRoute}
            onChangeRouteType={handleChangeRouteType}
            onAddRoute={handleAddRoute}
            onMoveDelivery={handleMoveDelivery}
            onReorderStop={handleReorderStop}
          />

          <DeliveryTable
            deliveries={deliveries}
            routes={routes}
            unassigned={unassigned}
            onUpdate={handleUpdateDelivery}
            onAdd={handleAddDelivery}
            onRemove={handleRemoveDelivery}
          />
        </aside>

        <main className="min-h-[400px] flex-1 overflow-hidden lg:min-h-0">
          <div className="h-full min-h-[400px] overflow-hidden rounded-lg border border-zinc-200">
            <Map
              pantry={PANTRY}
              routes={routes}
              unassigned={unassigned}
              selectedRouteId={selectedRouteId}
              settings={settings}
              onDeliveryMove={handleUpdateDelivery}
              onDeliveryAdd={handleAddDeliveryAt}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
