"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BulkAssignBar, type BulkTarget } from "@/components/bulk-assign-bar";
import { DeliveryTable } from "@/components/delivery-table";
import type { DragPayload } from "@/components/route-card";
import { RoutePanel } from "@/components/route-panel";
import { SettingsPanel } from "@/components/settings-panel";
import { SheetIssuesPanel } from "@/components/sheet-issues-panel";
import { TestDataPanel } from "@/components/test-data-panel";
import { UnassignedPanel } from "@/components/unassigned-panel";
import {
  applyDeliveryUpdate,
  createDeliveryAt,
  createEmptyDelivery,
  removeDelivery,
} from "@/lib/deliveries";
import { BIKE_MAX_STOPS } from "@/lib/grouping";
import { generateRandomDeliveries } from "@/lib/random-deliveries";
import { generateRoutes, buildTypeOverridesFromRoutes } from "@/lib/routing";
import type { DeliveryLoadResult, SheetIssue } from "@/lib/sheets/types";
import { fetchRouteGeometry } from "@/lib/routing/fetchRouteGeometry";
import { isGeometryStale } from "@/lib/routing/geometryCache";
import {
  changeRouteType,
  createRoute,
  moveDeliveryBetweenGroups,
  moveManyDeliveriesToGroup,
  UNASSIGNED_ROUTE_ID,
} from "@/lib/routeEdits";
import { getDefaultPlannerState, getStorageAdapter } from "@/lib/storage";
import { PANTRY } from "@/lib/types";
import type { Delivery, Route, RouteType, Settings } from "@/lib/types";
import { loadDeliveries, saveRoutes } from "@/services/googleSheets";

const Map = dynamic(() => import("@/components/map").then((m) => m.Map), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500">
      Loading map…
    </div>
  ),
});

function describeLoad(result: DeliveryLoadResult): string {
  if (result.error) return `Couldn't load from Google Sheets: ${result.error}`;
  if (result.source === "sample") {
    return "Showing sample deliveries — Google Sheets isn't connected yet.";
  }
  if (result.source === "local") {
    return `Using ${result.deliveries.length} deliveries from data/deliveries.local.json (development only).`;
  }
  const inactive =
    result.skippedInactive > 0
      ? ` (${result.skippedInactive} inactive skipped)`
      : "";
  return `Loaded ${result.deliveries.length} deliveries from Google Sheets${inactive}.`;
}

export function Home() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [unassigned, setUnassigned] = useState<Delivery[]>([]);
  const [settings, setSettings] = useState<Settings>(
    getDefaultPlannerState().settings,
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [assignRouteId, setAssignRouteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hiddenRouteIds, setHiddenRouteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [sheetIssues, setSheetIssues] = useState<SheetIssue[]>([]);
  const [deliverySource, setDeliverySource] = useState("mock");

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const saved = await getStorageAdapter().load();
      // A saved sheet plan already carries its deliveries. Don't re-read the
      // sheet (and geocode its addresses) on every open; "Reload from
      // Sheets" pulls in later edits on demand. The other sources are cheap
      // to check, and a changed one means the saved routes are stale.
      const keepSavedSheetPlan =
        saved?.deliverySource === "sheet" && saved.deliveries.length > 0;
      const loaded = keepSavedSheetPlan ? null : await loadDeliveries();
      if (cancelled) return;

      if (saved) setSettings(saved.settings);
      // State saved before sources were tracked came from the sample data.
      const savedSource = saved?.deliverySource ?? "mock";
      const sameDataSet = !loaded || loaded.dataSet === savedSource;
      // A failed read keeps the saved plan rather than showing nothing.
      if (saved && (sameDataSet || loaded?.error)) {
        setDeliverySource(savedSource);
        setDeliveries(
          saved.deliveries.length > 0
            ? saved.deliveries
            : (loaded?.deliveries ?? []),
        );
        setRoutes(saved.routes);
        setUnassigned(saved.unassigned);
      } else if (loaded) {
        // New or changed data set: saved routes point at the old deliveries.
        setDeliverySource(loaded.dataSet);
        setDeliveries(loaded.deliveries);
        setSheetIssues(loaded.issues);
      }
      if (loaded) setStatus(describeLoad(loaded));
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
        deliverySource: string;
      }>,
    ) => {
      void getStorageAdapter().save({
        deliveries: next.deliveries ?? deliveries,
        routes: next.routes ?? routes,
        unassigned: next.unassigned ?? unassigned,
        settings: next.settings ?? settings,
        deliverySource: next.deliverySource ?? deliverySource,
      });
    },
    [deliveries, routes, unassigned, settings, deliverySource],
  );

  const geometryFetchInFlight = useRef<Set<string>>(new Set());

  useEffect(() => {
    const staleRoutes = routes.filter(
      (r) =>
        r.stops.length > 0 &&
        isGeometryStale(r) &&
        !geometryFetchInFlight.current.has(r.id),
    );
    if (staleRoutes.length === 0) return;

    let cancelled = false;

    async function syncGeometry() {
      for (const route of staleRoutes) {
        geometryFetchInFlight.current.add(route.id);
      }

      const results = await Promise.all(
        staleRoutes.map(async (route) => ({
          id: route.id,
          geometry: await fetchRouteGeometry(PANTRY, route),
        })),
      );

      for (const route of staleRoutes) {
        geometryFetchInFlight.current.delete(route.id);
      }

      if (cancelled) return;

      const resultById = Object.fromEntries(
        results.filter((r) => r.geometry).map((r) => [r.id, r.geometry]),
      );
      // Bail out if every fetch failed — setRoutes would otherwise produce a
      // new array reference with no real change, re-triggering this effect
      // (via the `routes` dependency) in a tight retry loop.
      if (Object.keys(resultById).length === 0) return;

      const nextRoutes = routes.map((r) => {
        const geometry = resultById[r.id];
        return geometry ? { ...r, geometry } : r;
      });
      setRoutes(nextRoutes);
      persist({ routes: nextRoutes });
    }

    void syncGeometry();
    return () => {
      cancelled = true;
    };
  }, [routes, persist]);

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
    setAssignRouteId(null);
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

  async function handleReloadFromSheet() {
    if (deliveries.length > 0 || routes.length > 0) {
      const confirmed = window.confirm(
        "Replace the current deliveries with the latest from Google Sheets? Your current routes will be cleared.",
      );
      if (!confirmed) return;
    }

    setReloading(true);
    setStatus(null);
    const loaded = await loadDeliveries();
    setReloading(false);

    if (loaded.source === "sample") {
      setStatus(
        "Google Sheets isn't connected yet, so there's nothing to reload — see docs/google-sheets.md.",
      );
      return;
    }
    setStatus(describeLoad(loaded));
    // Keep the current plan (and the issues that describe it) when the
    // sheet couldn't be read at all.
    if (loaded.error) return;

    setSheetIssues(loaded.issues);
    setDeliverySource(loaded.dataSet);
    setDeliveries(loaded.deliveries);
    setRoutes([]);
    setUnassigned(loaded.deliveries);
    setSelectedRouteId(null);
    setAssignRouteId(null);
    setSelectedIds(new Set());
    persist({
      deliveries: loaded.deliveries,
      routes: [],
      unassigned: loaded.deliveries,
      deliverySource: loaded.dataSet,
    });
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
    setAssignRouteId(route.id);
    persist({ routes: nextRoutes });
  }

  function applyGroupMove(
    baseRoutes: Route[],
    deliveryIds: string[],
    toRouteId: string,
  ) {
    const result = moveManyDeliveriesToGroup(
      baseRoutes,
      unassigned,
      deliveryIds,
      toRouteId,
    );
    setRoutes(result.routes);
    setUnassigned(result.unassigned);
    persist({ routes: result.routes, unassigned: result.unassigned });

    const target = result.routes.find((r) => r.id === toRouteId);
    if (target?.type === "bike" && target.stops.length > BIKE_MAX_STOPS) {
      setStatus(
        `${target.name} now has ${target.stops.length} stops — bike routes carry at most ${BIKE_MAX_STOPS} bags.`,
      );
    }
  }

  function handleToggleSelect(deliveryId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(deliveryId)) next.delete(deliveryId);
      else next.add(deliveryId);
      return next;
    });
  }

  function handleLassoSelect(deliveryIds: string[]) {
    setSelectedIds((prev) => new Set([...prev, ...deliveryIds]));
  }

  function handleToggleRouteVisible(routeId: string) {
    setHiddenRouteIds((prev) => {
      const next = new Set(prev);
      if (next.has(routeId)) next.delete(routeId);
      else next.add(routeId);
      return next;
    });
  }

  function handleSetAllRoutesVisible(visible: boolean) {
    setHiddenRouteIds(visible ? new Set() : new Set(routes.map((r) => r.id)));
  }

  function handleBulkMove(target: BulkTarget) {
    let baseRoutes = routes;
    let toRouteId: string;
    if (target.kind === "new") {
      const route = createRoute(routes, target.type);
      baseRoutes = [...routes, route];
      toRouteId = route.id;
      setSelectedRouteId(route.id);
    } else {
      toRouteId = target.routeId;
    }
    applyGroupMove(baseRoutes, [...selectedIds], toRouteId);
    setSelectedIds(new Set());
  }

  function handleAssignClick(deliveryId: string) {
    const route = routes.find((r) => r.id === assignRouteId);
    if (!route) return;
    const alreadyInRoute = route.stops.some(
      (s) => s.delivery.id === deliveryId,
    );
    applyGroupMove(
      routes,
      [deliveryId],
      alreadyInRoute ? UNASSIGNED_ROUTE_ID : route.id,
    );
  }

  function handleToggleAssign(routeId: string) {
    setAssignRouteId((prev) => (prev === routeId ? null : routeId));
    setSelectedRouteId(routeId);
  }

  function handleUpdateDelivery(updated: Delivery) {
    const next = applyDeliveryUpdate(deliveries, routes, unassigned, updated);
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

  function handleGenerateTestData(count: number, mode: "add" | "replace") {
    const generated = generateRandomDeliveries({
      count,
      maxRadiusMiles: settings.bikeRadiusMiles * 1.2,
    });

    if (mode === "replace") {
      setDeliveries(generated);
      setRoutes([]);
      setUnassigned(generated);
      setSelectedRouteId(null);
      setAssignRouteId(null);
      setSelectedIds(new Set());
      persist({ deliveries: generated, routes: [], unassigned: generated });
      setStatus(`Replaced deliveries with ${generated.length} random ones.`);
      return;
    }

    const nextDeliveries = [...deliveries, ...generated];
    const nextUnassigned = [...unassigned, ...generated];
    setDeliveries(nextDeliveries);
    setUnassigned(nextUnassigned);
    persist({ deliveries: nextDeliveries, unassigned: nextUnassigned });
    setStatus(`Added ${generated.length} random deliveries.`);
  }

  function handleRemoveDelivery(deliveryId: string) {
    const next = removeDelivery(deliveries, routes, unassigned, deliveryId);
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    setSelectedIds((prev) => {
      const nextIds = new Set(prev);
      nextIds.delete(deliveryId);
      return nextIds;
    });
    persist(next);
  }

  function handleSettingsChange(next: Settings) {
    setSettings(next);
    persist({ settings: next });
  }

  const showUnassigned = unassigned.length > 0 || routes.length > 0;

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
    // Never taller than the screen on desktop, so the sidebar scrolls inside
    // it and the map fills only what's visible. (Left to grow, the page took
    // the sidebar's height and pushed the bottom of the map off-screen, which
    // put its center — the pantry — well below the middle of the window.) A
    // max-height, not a height: as a flex: 1 item this div's flex-basis would
    // override `height`.
    <div className="flex min-h-0 flex-1 flex-col lg:max-h-dvh">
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
            onClick={handleReloadFromSheet}
            disabled={reloading}
            className="rounded border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
          >
            {reloading ? "Reloading…" : "Reload from Sheets"}
          </button>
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
          {selectedIds.size > 0 && (
            <BulkAssignBar
              count={selectedIds.size}
              routes={routes}
              onMove={handleBulkMove}
              onClear={() => setSelectedIds(new Set())}
            />
          )}

          {sheetIssues.length > 0 && (
            <SheetIssuesPanel
              issues={sheetIssues}
              onDismiss={() => setSheetIssues([])}
            />
          )}

          <SettingsPanel settings={settings} onChange={handleSettingsChange} />

          <TestDataPanel onGenerate={handleGenerateTestData} />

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
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onDrop={(payload, toIndex) =>
                handleMoveDelivery(payload, UNASSIGNED_ROUTE_ID, toIndex)
              }
            />
          )}

          <RoutePanel
            routes={routes}
            selectedRouteId={selectedRouteId}
            assignRouteId={assignRouteId}
            selectedIds={selectedIds}
            hiddenRouteIds={hiddenRouteIds}
            onToggleSelect={handleToggleSelect}
            onToggleAssign={handleToggleAssign}
            onToggleVisible={handleToggleRouteVisible}
            onSetAllVisible={handleSetAllRoutesVisible}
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
          {/* A fixed height below desktop: a min-height alone gave the map's
              height: 100% nothing to resolve against, so it collapsed to 0px. */}
          <div className="h-[400px] overflow-hidden rounded-lg border border-zinc-200 lg:h-full">
            <Map
              pantry={PANTRY}
              routes={routes}
              unassigned={unassigned}
              selectedRouteId={selectedRouteId}
              hiddenRouteIds={hiddenRouteIds}
              settings={settings}
              selectedIds={selectedIds}
              assignRoute={routes.find((r) => r.id === assignRouteId) ?? null}
              onDeliveryMove={handleUpdateDelivery}
              onDeliveryAdd={handleAddDeliveryAt}
              onAssignClick={handleAssignClick}
              onExitAssign={() => setAssignRouteId(null)}
              onLassoSelect={handleLassoSelect}
              onRouteClick={(routeId) =>
                setSelectedRouteId((current) =>
                  current === routeId ? null : routeId,
                )
              }
              onDeliveryRemove={handleRemoveDelivery}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
