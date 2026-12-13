"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { display } from "@/app/fonts";
import { PlannerHeader } from "@/components/planner-header";
import { Icon } from "@/components/pantry-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { BulkAssignBar, type BulkTarget } from "@/components/bulk-assign-bar";
import {
  CreateGroupDialog,
  type NewGroup,
} from "@/components/create-group-dialog";
import { CsvImportPanel } from "@/components/csv-import-panel";
import { HelpMenu } from "@/components/help-menu";
import { DeliveryEditor } from "@/components/delivery-editor";
import { DeliveryTable, findRouteName } from "@/components/delivery-table";
import type { DragPayload } from "@/components/route-card";
import { RoutePanel } from "@/components/route-panel";
import { SaveToSheetDialog } from "@/components/save-to-sheet-dialog";
import { PlanSummary } from "@/components/plan-summary";
import { SettingsPanel } from "@/components/settings-panel";
import { SuggestGroupsPanel } from "@/components/suggest-groups-panel";
import { SheetConnectPanel } from "@/components/sheet-connect-panel";
import { SheetIssuesPanel } from "@/components/sheet-issues-panel";
import { TestDataPanel } from "@/components/test-data-panel";
import { UnassignedPanel } from "@/components/unassigned-panel";
import {
  usePlanHistory,
  type PlanSnapshot,
} from "@/components/use-plan-history";
import {
  applyDeliveryUpdate,
  applySavedRows,
  createDeliveryAt,
  createEmptyDelivery,
  removeDelivery,
} from "@/lib/deliveries";
import { parseDeliveriesCsv } from "@/lib/csv-deliveries";
import { lookupAddress } from "@/lib/geocoding/lookupAddress";
import { GOOGLE_SHEETS_ENABLED } from "@/lib/features";
import {
  isGoogleConfigured,
  preloadGoogleSignIn,
} from "@/lib/google/googleAuth";
import { generateRandomDeliveries } from "@/lib/random-deliveries";
import { generateRoutes, tripMiles } from "@/lib/routing";
import type { SaveMode } from "@/lib/sheets/saveRoutesToSheet";
import {
  plannerQuery,
  sheetDataSet,
  sheetRefFromQuery,
  type SheetRef,
} from "@/lib/sheets/sheetLink";
import type {
  DeliveryLoadResult,
  SheetIssue,
  SheetSnapshot,
} from "@/lib/sheets/types";
import { loadRouteGeometry } from "@/lib/routing/fetchRouteGeometry";
import { isGeometryStale, stopSignature } from "@/lib/routing/geometryCache";
import {
  changeRouteType,
  setRouteCart,
  createRoute,
  moveDeliveryBetweenGroups,
  moveManyDeliveriesToGroup,
  moveRespectingLocks,
  reorderRouteStops,
  UNASSIGNED_ROUTE_ID,
  withLockedRoutes,
} from "@/lib/routeEdits";
import { isTourActive } from "@/lib/onboarding/tour-progress";
import {
  deleteDeliveries,
  deleteGroups,
  type GroupDeliveriesFate,
} from "@/lib/bulkDelete";
import { getDefaultPlannerState, getStorageAdapter } from "@/lib/storage";
import { placeEveryDelivery } from "@/lib/storage/migrate";
import { bagsFor, plural } from "@/lib/planTotals";
import { PANTRY } from "@/lib/types";
import { returnsToPantry } from "@/lib/types";
import type { Delivery, Route, RouteType, Settings } from "@/lib/types";
import {
  chooseSheet,
  loadDeliveries,
  loadSheet,
  saveToSheet,
  signIn,
  type SheetOutcome,
} from "@/services/googleSheets";

const Map = dynamic(() => import("@/components/map").then((m) => m.Map), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500">
      Loading map…
    </div>
  ),
});

function describeLoad(result: DeliveryLoadResult): string {
  if (result.source === "sample") {
    return GOOGLE_SHEETS_ENABLED
      ? "Showing sample deliveries — no Google Sheet is connected."
      : "Showing sample deliveries. Use Import to add a CSV.";
  }
  if (result.source === "local") {
    return `Using ${result.deliveries.length} deliveries from data/deliveries.local.json (development only).`;
  }
  const skipped = [
    result.skippedBackups > 0 && `${result.skippedBackups} backup-route rows`,
    result.skippedInactive > 0 && `${result.skippedInactive} inactive`,
  ].filter(Boolean);
  const note =
    skipped.length > 0 ? ` (left as they are: ${skipped.join(", ")})` : "";
  return `Loaded ${result.deliveries.length} deliveries and ${result.routes.length} routes from “${result.sheet?.tabTitle}”${note}.`;
}

/** Points the address bar at the open sheet, so it can be copied and
 * shared as is. */
function showSheetInUrl(ref: SheetRef) {
  if (!GOOGLE_SHEETS_ENABLED) return;
  window.history.replaceState(null, "", plannerQuery(ref));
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
  // The delivery whose pin was last clicked; `nonce` makes clicking the same
  // pin twice scroll to it again.
  const [focusedDelivery, setFocusedDelivery] = useState<{
    id: string;
    nonce: number;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Deliveries going into a new group while the Create group dialog is
  // open; null while it's closed.
  const [creatingFor, setCreatingFor] = useState<string[] | null>(null);
  const [toolResetKey, setToolResetKey] = useState(0);
  // The delivery open in the edit panel.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hiddenRouteIds, setHiddenRouteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [sheetIssues, setSheetIssues] = useState<SheetIssue[]>([]);
  const [deliverySource, setDeliverySource] = useState("mock");
  const [sheet, setSheet] = useState<SheetSnapshot | null>(null);
  const [pendingSheetRef, setPendingSheetRef] = useState<SheetRef | null>(null);
  const googleConfigured = isGoogleConfigured();
  const history = usePlanHistory({ deliveries, routes, unassigned });

  useEffect(() => {
    let cancelled = false;
    if (GOOGLE_SHEETS_ENABLED) preloadGoogleSignIn();

    async function init() {
      const linked = GOOGLE_SHEETS_ENABLED
        ? sheetRefFromQuery(window.location.search)
        : null;
      const saved = await getStorageAdapter().load();
      if (cancelled) return;
      if (saved) setSettings(saved.settings);

      // A saved sheet plan already carries its deliveries. Don't re-read the
      // sheet (and geocode its addresses) on every open; "Reload from
      // Sheets" pulls in later edits on demand.
      if (saved?.sheet) {
        const savedSheet = saved.sheet;
        setSheet(savedSheet);
        setDeliverySource(saved.deliverySource ?? sheetDataSet(savedSheet));
        setDeliveries(saved.deliveries);
        setRoutes(saved.routes);
        setUnassigned(saved.unassigned);
        const sameSheet =
          linked?.spreadsheetId === savedSheet.spreadsheetId &&
          (linked.gid === undefined || linked.gid === savedSheet.gid);
        if (linked && !sameSheet) {
          // Someone sent a link to another sheet. Opening it needs a click
          // (for Google sign-in) and replaces this plan, so offer it.
          setPendingSheetRef(linked);
        } else {
          showSheetInUrl(savedSheet);
        }
        setLoading(false);
        return;
      }

      // Opening a linked sheet needs Google sign-in, which needs a click;
      // until then, show what this browser would otherwise show.
      if (linked) setPendingSheetRef(linked);

      // The local and sample data sets are cheap to check, and a changed one
      // means the saved routes are stale.
      const loaded = await loadDeliveries();
      if (cancelled) return;
      // State saved before sources were tracked came from the sample data.
      const savedSource = saved?.deliverySource ?? "mock";
      if (saved && loaded.dataSet === savedSource) {
        setDeliverySource(savedSource);
        // Every delivery is either on a group or waiting for one; nothing
        // is grouped automatically.
        const plan = placeEveryDelivery(
          saved.deliveries.length > 0 ? saved.deliveries : loaded.deliveries,
          saved.routes,
          saved.unassigned,
        );
        setDeliveries(plan.deliveries);
        setRoutes(plan.routes);
        setUnassigned(plan.unassigned);
      } else {
        // New or changed data set: saved groups point at the old
        // deliveries. The new ones all start out not in a group.
        setDeliverySource(loaded.dataSet);
        setDeliveries(loaded.deliveries);
        setRoutes([]);
        setUnassigned(loaded.deliveries);
      }
      setStatus(describeLoad(loaded));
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
        sheet: SheetSnapshot | null;
      }>,
    ) => {
      const nextSheet = next.sheet === undefined ? sheet : next.sheet;
      void getStorageAdapter().save({
        deliveries: next.deliveries ?? deliveries,
        routes: next.routes ?? routes,
        unassigned: next.unassigned ?? unassigned,
        settings: next.settings ?? settings,
        deliverySource: next.deliverySource ?? deliverySource,
        sheet: nextSheet ?? undefined,
      });
    },
    [deliveries, routes, unassigned, settings, deliverySource, sheet],
  );

  // A pin clicked on the map: bring its row in the sidebar into view, then
  // let the highlight fade. Only side by side — stacked, the sidebar is
  // below the map and scrolling the page would carry the map away.
  useEffect(() => {
    if (!focusedDelivery) return;
    if (window.matchMedia("(min-width: 680px)").matches) {
      document
        .querySelector(
          `li[data-delivery-id="${CSS.escape(focusedDelivery.id)}"]`,
        )
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    const timer = setTimeout(() => setFocusedDelivery(null), 2500);
    return () => clearTimeout(timer);
  }, [focusedDelivery]);

  const quickImportInput = useRef<HTMLInputElement>(null);
  const geometryFetchInFlight = useRef<Set<string>>(new Set());
  // Groups whose street directions didn't load, by the stops they had at
  // the time: not asked again until those change or someone retries.
  const [directionsTrouble, setDirectionsTrouble] = useState<
    Record<string, { signature: string; reason: string; detail?: string }>
  >({});

  useEffect(() => {
    const staleRoutes = routes.filter(
      (r) =>
        r.stops.length > 0 &&
        isGeometryStale(r) &&
        !geometryFetchInFlight.current.has(r.id) &&
        directionsTrouble[r.id]?.signature !== stopSignature(r),
    );
    if (staleRoutes.length === 0) return;

    let cancelled = false;

    async function syncGeometry() {
      for (const route of staleRoutes) {
        geometryFetchInFlight.current.add(route.id);
      }

      const results = await Promise.all(
        staleRoutes.map(async (route) => ({
          route,
          result: await loadRouteGeometry(PANTRY, route),
        })),
      );

      for (const route of staleRoutes) {
        geometryFetchInFlight.current.delete(route.id);
      }

      if (cancelled) return;

      // A failure leaves the group exactly as it is; its card says why and
      // shows straight-line distances meanwhile.
      setDirectionsTrouble((prev) => {
        const next = { ...prev };
        for (const { route, result } of results) {
          if (result.ok) delete next[route.id];
          else {
            next[route.id] = {
              signature: stopSignature(route),
              reason: result.reason,
              detail: result.detail,
            };
          }
        }
        return next;
      });

      const resultById = Object.fromEntries(
        results.flatMap(({ route, result }) =>
          result.ok ? [[route.id, result.geometry]] : [],
        ),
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
  }, [routes, persist, directionsTrouble]);

  /**
   * The optional automatic grouping, for deliveries not in a group only.
   * Only this button runs it, and it never changes a group that already
   * exists: who's in a group is always someone's choice.
   */
  function handleSuggestGroups() {
    if (unassigned.length === 0) {
      setStatus(
        "Everyone is already in a group. Suggest groups only looks at deliveries that aren't in one.",
      );
      return;
    }
    setGenerating(true);
    const plan = generateRoutes(unassigned, settings, PANTRY);
    setGenerating(false);
    if (plan.routes.length === 0) {
      setStatus(
        `No groups to suggest: the ${plural(unassigned.length, "delivery", "deliveries")} not in a group are all outside the bicycle ring.`,
      );
      return;
    }
    history.record();
    // Existing groups come through untouched; new ones get names and
    // colors that don't clash with them.
    const nextRoutes = withLockedRoutes(routes, plan.routes);
    setRoutes(nextRoutes);
    setUnassigned(plan.unassigned);
    setAssignRouteId(null);
    persist({ routes: nextRoutes, unassigned: plan.unassigned });
    const grouped = unassigned.length - plan.unassigned.length;
    setStatus(
      `Suggested ${plural(plan.routes.length, "new group")} for ${plural(grouped, "delivery", "deliveries")}` +
        (plan.unassigned.length > 0
          ? ` (${plan.unassigned.length} outside the bicycle ring left as they are)`
          : "") +
        ". Groups you already had weren't changed. Undo takes the suggestion back.",
    );
  }

  /** Shows a freshly opened sheet tab, replacing the current plan. */
  function applySheetLoad(loaded: DeliveryLoadResult) {
    const loadedSheet = loaded.sheet ?? null;
    history.clear();
    setSheet(loadedSheet);
    setPendingSheetRef(null);
    setSheetIssues(loaded.issues);
    setDeliverySource(loaded.dataSet);
    setDeliveries(loaded.deliveries);
    setRoutes(loaded.routes);
    setUnassigned(loaded.unassigned);
    setSelectedRouteId(null);
    setAssignRouteId(null);
    setSelectedIds(new Set());
    setHiddenRouteIds(new Set());
    persist({
      deliveries: loaded.deliveries,
      routes: loaded.routes,
      unassigned: loaded.unassigned,
      deliverySource: loaded.dataSet,
      sheet: loadedSheet,
    });
    if (loadedSheet) showSheetInUrl(loadedSheet);
    setStatus(describeLoad(loaded));
  }

  /**
   * Signs in (straight from the click, so the popup isn't blocked), checks
   * that replacing the current plan is fine, then opens a sheet.
   */
  async function openSheet(
    confirmMessage: string,
    open: () => Promise<SheetOutcome<DeliveryLoadResult> | null>,
  ) {
    const signedIn = await signIn();
    if (!signedIn.ok) {
      setStatus(signedIn.error);
      return;
    }
    if (routes.length > 0 && !window.confirm(confirmMessage)) return;

    setSheetBusy(true);
    setStatus(
      "Opening the sheet — the first load of a long sheet looks up every address and takes a while…",
    );
    const outcome = await open();
    setSheetBusy(false);
    if (!outcome) {
      setStatus(null);
      return;
    }
    // A failed read keeps the current plan rather than showing nothing.
    if (!outcome.ok) {
      setStatus(`Couldn't open the sheet: ${outcome.error}`);
      return;
    }
    applySheetLoad(outcome.value);
  }

  function handleOpenSheet(ref: SheetRef) {
    void openSheet(
      "Open this sheet? It replaces your current routes — save them to Google Sheets first if you want to keep them.",
      () => loadSheet(ref),
    );
  }

  function handleChooseSheet() {
    void openSheet(
      "Open another sheet? It replaces your current routes — save them to Google Sheets first if you want to keep them.",
      chooseSheet,
    );
  }

  function handleReloadFromSheet() {
    if (!sheet) {
      setStatus("Open a Google Sheet first, under Google Sheet on the left.");
      return;
    }
    void openSheet(
      `Replace your current routes with the latest from “${sheet.tabTitle}”? Changes you haven't saved to Google Sheets will be lost.`,
      () => loadSheet({ spreadsheetId: sheet.spreadsheetId, gid: sheet.gid }),
    );
  }

  async function handleSave(mode: SaveMode, tabTitle: string) {
    if (!sheet) return;
    setSaveDialogOpen(false);
    setSaving(true);
    setStatus("Saving to Google Sheets…");
    const outcome = await saveToSheet({
      mode,
      tabTitle,
      sheet,
      // Street geometry is only for drawing; the sheet doesn't need it.
      routes: routes.map(({ geometry: _geometry, ...route }) => {
        void _geometry;
        return route;
      }),
      deliveries,
    });
    setSaving(false);
    if (!outcome.ok) {
      setStatus(`Couldn't save to Google Sheets: ${outcome.error}`);
      return;
    }

    const saved = outcome.value.sheet;
    const next = applySavedRows(
      deliveries,
      routes,
      unassigned,
      outcome.value.rowByDeliveryId,
    );
    const dataSet = sheetDataSet(saved);
    setSheet(saved);
    setDeliverySource(dataSet);
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    persist({ ...next, sheet: saved, deliverySource: dataSet });
    showSheetInUrl(saved);
    const count = routes.filter((r) => r.stops.length > 0).length;
    setStatus(
      mode === "new-tab"
        ? `Saved ${count} routes to a new tab, “${saved.tabTitle}”. The planner now works from that tab.`
        : `Saved ${count} routes over “${saved.tabTitle}”.`,
    );
  }

  function handleDeliverySelect(deliveryId: string) {
    // Open the pin's group, so its row is there to show.
    const route = routes.find((r) =>
      r.stops.some((s) => s.delivery.id === deliveryId),
    );
    if (route) setSelectedRouteId(route.id);
    setFocusedDelivery((current) => ({
      id: deliveryId,
      nonce: (current?.nonce ?? 0) + 1,
    }));
  }

  function handleMoveDelivery(
    payload: DragPayload,
    toRouteId: string,
    toIndex: number,
  ) {
    // Locked groups keep their members; reordering inside one is fine.
    if (payload.fromRouteId !== toRouteId) {
      const locked = [payload.fromRouteId, toRouteId]
        .map((id) => routes.find((r) => r.id === id))
        .find((r) => r?.locked);
      if (locked) {
        setStatus(lockedMessage(locked));
        return;
      }
    }
    history.record();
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

  /** Puts one group's stops in a short order from the pantry. Only that
   * group's order changes; nobody joins or leaves any group. */
  function handleAutoOrderRoute(routeId: string) {
    const route = routes.find((r) => r.id === routeId);
    if (!route) return;
    const nextRoutes = reorderRouteStops(routes, routeId, PANTRY);
    const reordered = nextRoutes.find((r) => r.id === routeId) ?? route;
    const miles = (r: Route) =>
      tripMiles(
        PANTRY,
        r.stops.map((s) => s.delivery),
        returnsToPantry(r) ? PANTRY : undefined,
      ).toFixed(2);
    const unchanged = reordered.stops.every(
      (s, i) => s.delivery.id === route.stops[i].delivery.id,
    );
    if (unchanged) {
      setStatus(
        `${route.name}'s stops are already in the shortest order found.`,
      );
      return;
    }
    history.record();
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
    setStatus(
      `Put ${route.name}'s stops in a shorter order: ${miles(route)} → ${miles(reordered)} mi in straight lines. Who's in it didn't change; Undo puts the old order back.`,
    );
  }

  function handleToggleRouteLock(routeId: string) {
    if (assignRouteId === routeId) setAssignRouteId(null);
    history.record();
    const nextRoutes = routes.map((r) =>
      r.id === routeId ? { ...r, locked: !r.locked } : r,
    );
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
  }

  function handleRenameRoute(routeId: string, name: string) {
    history.record(`rename:${routeId}`);
    const nextRoutes = routes.map((r) =>
      r.id === routeId ? { ...r, name } : r,
    );
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
  }

  function handleChangeRouteType(routeId: string, newType: RouteType) {
    history.record();
    const nextRoutes = changeRouteType(routes, routeId, newType);
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
  }

  /** Walkers with a cart bring it back, so their trip ends at the pantry.
   * The stop order stays as it is until someone asks for a new one. */
  function handleSetRouteCart(routeId: string, cart: boolean) {
    const route = routes.find((r) => r.id === routeId);
    if (!route) return;
    history.record();
    const nextRoutes = setRouteCart(routes, routeId, cart);
    setRoutes(nextRoutes);
    persist({ routes: nextRoutes });
    setStatus(
      cart
        ? `${route.name} takes a cart and ends back at the pantry. Suggest stop order plans the stops around the trip back.`
        : `${route.name} has no cart and finishes at the last stop.`,
    );
  }

  /** Opens the Create group dialog for these deliveries (none for an
   * empty group to fill by tapping pins). */
  function handleCreateGroup(deliveryIds: string[] = [...selectedIds]) {
    setCreatingFor(deliveryIds);
  }

  /** Makes the group named in the dialog and moves its deliveries in, as
   * one step for Undo. */
  function handleConfirmCreateGroup(group: NewGroup) {
    const deliveryIds = creatingFor ?? [];
    setCreatingFor(null);
    const route: Route = { ...createRoute(routes, group.type), ...group };
    history.record();
    const result = moveManyDeliveriesToGroup(
      [...routes, route],
      unassigned,
      deliveryIds,
      route.id,
      PANTRY,
    );
    setRoutes(result.routes);
    setUnassigned(result.unassigned);
    persist({ routes: result.routes, unassigned: result.unassigned });
    setSelectedRouteId(route.id);
    setSelectedIds(new Set());
    setToolResetKey((k) => k + 1);
    if (deliveryIds.length === 0) {
      setAssignRouteId(route.id);
      setStatus(
        `Created ${route.name}. Tap pins on the map to add them, then press Done.`,
      );
    } else {
      setAssignRouteId(null);
      setStatus(
        `Created ${route.name} with ${plural(deliveryIds.length, "delivery", "deliveries")}. Undo takes it back.`,
      );
    }
  }

  /** Deletes a group; its deliveries go back to not being in a group. */
  function handleDeleteGroup(routeId: string) {
    const route = routes.find((r) => r.id === routeId);
    if (!route) return;
    if (route.locked) {
      setStatus(lockedMessage(route));
      return;
    }
    const count = route.stops.length;
    if (
      count > 0 &&
      !window.confirm(
        `Delete ${route.name}? Its ${plural(count, "delivery", "deliveries")} will go back to Not in a group.`,
      )
    ) {
      return;
    }
    history.record();
    const nextRoutes = routes.filter((r) => r.id !== routeId);
    const nextUnassigned = [
      ...unassigned,
      ...route.stops.map((s) => s.delivery),
    ];
    setRoutes(nextRoutes);
    setUnassigned(nextUnassigned);
    persist({ routes: nextRoutes, unassigned: nextUnassigned });
    if (selectedRouteId === routeId) setSelectedRouteId(null);
    if (assignRouteId === routeId) setAssignRouteId(null);
    setStatus(
      `Deleted ${route.name}.` +
        (count > 0
          ? ` ${plural(count, "delivery", "deliveries")} went back to Not in a group.`
          : "") +
        " Undo brings it back.",
    );
  }

  /**
   * Moves deliveries into a group (or out of every group), leaving locked
   * groups exactly as they are. Says why when a lock stopped anything.
   * Returns what moved, or null when nothing did.
   */
  function applyGroupMove(deliveryIds: string[], toRouteId: string) {
    const result = moveRespectingLocks(
      routes,
      unassigned,
      deliveryIds,
      toRouteId,
      PANTRY,
    );
    if (result.lockedTarget) {
      setStatus(lockedMessage(result.lockedTarget));
      return null;
    }
    if (result.moved.length > 0) {
      history.record();
      setRoutes(result.routes);
      setUnassigned(result.unassigned);
      persist({ routes: result.routes, unassigned: result.unassigned });
    }
    if (result.keptLocked.length > 0) {
      const names = [...new Set(result.keptLocked.map((k) => k.route.name))];
      setStatus(
        `${plural(result.keptLocked.length, "delivery", "deliveries")} stayed in ${names.join(", ")}, which ${names.length === 1 ? "is" : "are"} locked.` +
          (result.moved.length > 0
            ? ` Moved the other ${result.moved.length}.`
            : " Unlock a group to change who's in it."),
      );
    }
    return result.moved.length > 0 ? result : null;
  }

  function lockedMessage(route: Route): string {
    return `${route.name} is locked, so who's in it can't change. Open it and press Locked to unlock it.`;
  }

  function handleToggleSelect(deliveryId: string) {
    handleTogglePick([deliveryId]);
  }

  /** Picks deliveries, or un-picks them when all of them already are. */
  function handleTogglePick(deliveryIds: string[]) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allPicked = deliveryIds.every((id) => prev.has(id));
      for (const id of deliveryIds) {
        if (allPicked) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function handlePick(deliveryIds: string[]) {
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
    const ids = [...selectedIds];
    if (target.kind === "new") {
      handleCreateGroup(ids);
      return;
    }
    const result = applyGroupMove(ids, target.routeId);
    if (!result) return;
    setSelectedIds(new Set());
    if (result.keptLocked.length > 0) return;
    const where =
      routes.find((r) => r.id === target.routeId)?.name ?? "Not in a group";
    setStatus(
      `Moved ${plural(ids.length, "delivery", "deliveries")} to ${where}. Undo puts them back.`,
    );
  }

  function handleMoveDeliveryTo(deliveryId: string, target: BulkTarget) {
    if (target.kind === "new") {
      handleCreateGroup([deliveryId]);
      return;
    }
    const name =
      deliveries.find((d) => d.id === deliveryId)?.recipientName ||
      "The delivery";
    const where =
      routes.find((r) => r.id === target.routeId)?.name ?? "Not in a group";
    if (applyGroupMove([deliveryId], target.routeId)) {
      setStatus(`Moved ${name} to ${where}.`);
    }
  }

  /**
   * A tap in Edit pins mode. A delivery not in the group comes in, from
   * Not in a group or from another (unlocked) group; one already in it
   * goes out. A shared pin moves all its deliveries together.
   */
  function handleAssignClick(deliveryIds: string[]) {
    const route = routes.find((r) => r.id === assignRouteId);
    if (!route) return;
    const inRoute = new Set(route.stops.map((s) => s.delivery.id));
    const allIn = deliveryIds.every((id) => inRoute.has(id));
    const from = new globalThis.Map(
      deliveryIds.map((id) => [
        id,
        routes.find((r) => r.stops.some((s) => s.delivery.id === id)) ?? null,
      ]),
    );
    const result = applyGroupMove(
      deliveryIds,
      allIn ? UNASSIGNED_ROUTE_ID : route.id,
    );
    if (!result || result.keptLocked.length > 0) return;

    const who =
      result.moved.length === 1
        ? deliveries.find((d) => d.id === result.moved[0])?.recipientName ||
          "The delivery"
        : plural(result.moved.length, "delivery", "deliveries");
    const sources = [
      ...new Set(result.moved.map((id) => from.get(id)?.name ?? null)),
    ];
    // A tapped pin goes where it fits best on the way, not always last, so
    // say where it went.
    const stopIndex =
      result.moved.length === 1
        ? (result.routes
            .find((r) => r.id === route.id)
            ?.stops.findIndex((s) => s.delivery.id === result.moved[0]) ?? -1)
        : -1;
    const where = stopIndex >= 0 ? ` as stop ${stopIndex + 1}` : "";
    if (allIn) {
      setStatus(`Took ${who} out of ${route.name}.`);
    } else if (sources.length === 1 && sources[0] === null) {
      setStatus(`Added ${who} to ${route.name}${where}.`);
    } else {
      const was = sources.map((name) => name ?? "Not in a group").join(", ");
      setStatus(`Moved ${who} from ${was} to ${route.name}${where}.`);
    }
  }

  function handleToggleAssign(routeId: string) {
    const route = routes.find((r) => r.id === routeId);
    if (route?.locked && assignRouteId !== routeId) {
      setStatus(lockedMessage(route));
      return;
    }
    setAssignRouteId((prev) => (prev === routeId ? null : routeId));
    setSelectedRouteId(routeId);
  }

  function handleUpdateDelivery(updated: Delivery) {
    history.record(`edit:${updated.id}`);
    const next = applyDeliveryUpdate(deliveries, routes, unassigned, updated);
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    persist(next);
  }

  /** Pins dragged on the map: one, or every delivery on a shared pin, as
   * one step for Undo. */
  function handleDeliveriesMove(updated: Delivery[]) {
    history.record();
    let next = { deliveries, routes, unassigned };
    for (const delivery of updated) {
      next = applyDeliveryUpdate(
        next.deliveries,
        next.routes,
        next.unassigned,
        delivery,
      );
    }
    setDeliveries(next.deliveries);
    setRoutes(next.routes);
    setUnassigned(next.unassigned);
    persist(next);
  }

  async function handleLookUpAddress(delivery: Delivery) {
    const address = delivery.address.trim();
    setStatus(`Looking up ${address}…`);
    const result = await lookupAddress(address);
    if (result.status === "error") {
      setStatus(`Couldn't look up ${address}: ${result.error}`);
      return;
    }
    if (result.status === "not_found") {
      setStatus(
        `Couldn't find ${address} near the pantry. Check the spelling, or drag the pin into place.`,
      );
      return;
    }
    handleUpdateDelivery({
      ...delivery,
      latitude: result.latitude,
      longitude: result.longitude,
    });
    setStatus(
      result.precise
        ? `Moved the pin to ${result.matched}.`
        : `Moved the pin to ${result.matched} — only the street matched, so check it's on the right building.`,
    );
  }

  function handleAddDelivery() {
    const delivery = createEmptyDelivery();
    addDelivery(delivery);
    setEditingId(delivery.id);
  }

  function handleAddDeliveryAt(latitude: number, longitude: number) {
    const delivery = createDeliveryAt(latitude, longitude);
    addDelivery(delivery);
    setEditingId(delivery.id);
    setStatus("Added a delivery where you clicked.");
  }

  function addDelivery(delivery: Delivery) {
    history.record();
    const nextDeliveries = [...deliveries, delivery];
    const nextUnassigned = [...unassigned, delivery];
    setDeliveries(nextDeliveries);
    setUnassigned(nextUnassigned);
    persist({ deliveries: nextDeliveries, unassigned: nextUnassigned });
  }

  /** Shared by CSV imports and both test-data sources. */
  function applyImportedDeliveries(
    incoming: Delivery[],
    mode: "add" | "replace",
    label: string,
  ) {
    history.record();
    if (mode === "replace") {
      setDeliveries(incoming);
      setRoutes([]);
      setUnassigned(incoming);
      setSelectedRouteId(null);
      setAssignRouteId(null);
      setSelectedIds(new Set());
      persist({ deliveries: incoming, routes: [], unassigned: incoming });
      setStatus(`Replaced deliveries with ${incoming.length} ${label}.`);
      return;
    }

    const nextDeliveries = [...deliveries, ...incoming];
    const nextUnassigned = [...unassigned, ...incoming];
    setDeliveries(nextDeliveries);
    setUnassigned(nextUnassigned);
    persist({ deliveries: nextDeliveries, unassigned: nextUnassigned });
    setStatus(`Added ${incoming.length} ${label}.`);
  }

  function handleGenerateTestData(count: number, mode: "add" | "replace") {
    const generated = generateRandomDeliveries({
      count,
      maxRadiusMiles: settings.bikeRadiusMiles * 1.2,
    });
    applyImportedDeliveries(generated, mode, "random ones");
  }

  async function applyCsv(
    csvText: string,
    mode: "add" | "replace",
    label: string,
    fileName: string,
  ) {
    const {
      deliveries: parsed,
      errors,
      needsLookup,
    } = parseDeliveriesCsv(csvText);
    const placed = [...parsed];
    const unplaced: string[] = [];
    let lookupUnavailable: string | null = null;

    if (needsLookup.length > 0) {
      setStatus(`Looking up ${needsLookup.length} address(es)…`);
    }
    for (const { rowNumber, delivery } of needsLookup) {
      if (lookupUnavailable) {
        unplaced.push(`Row ${rowNumber} (${delivery.address})`);
        continue;
      }
      const outcome = await lookupAddress(delivery.address);
      if (outcome.status === "found") {
        placed.push({
          ...delivery,
          latitude: outcome.latitude,
          longitude: outcome.longitude,
        });
      } else {
        // A failed call (no key, server down) won't get better row by row.
        if (outcome.status === "error") lookupUnavailable = outcome.error;
        unplaced.push(`Row ${rowNumber} (${delivery.address})`);
      }
    }

    // Original CSV order, wherever the rows came from.
    const order: Record<string, number> = {};
    [...parsed, ...needsLookup.map((r) => r.delivery)].forEach(
      (d) => (order[d.id] = Object.keys(order).length),
    );
    placed.sort((x, y) => order[x.id] - order[y.id]);

    const notes: string[] = [];
    if (unplaced.length > 0) {
      const reason = lookupUnavailable
        ? `address lookup failed: ${lookupUnavailable}`
        : "address lookup found nothing near the pantry";
      notes.push(
        `Couldn't place ${unplaced.length} row(s), not imported (${reason}): ${unplaced.join("; ")}. Add Latitude and Longitude to those rows, or fix the address, and import again.`,
      );
    }
    if (errors.length > 0) {
      const detail = errors.length > 1 ? `first: ${errors[0]}` : errors[0];
      notes.push(`Skipped ${errors.length} invalid row(s) (${detail}).`);
    }

    if (placed.length === 0) {
      setStatus(`${fileName} had no valid rows. ${notes.join(" ")}`.trim());
      return;
    }
    applyImportedDeliveries(placed, mode, label);
    if (notes.length > 0) {
      setStatus((prev) => `${prev ?? ""} ${notes.join(" ")}`.trim());
    }
  }

  async function handleImportCsv(file: File, mode: "add" | "replace") {
    setStatus(null);
    try {
      await applyCsv(await file.text(), mode, `from ${file.name}`, file.name);
    } catch {
      setStatus(`Couldn't read ${file.name}.`);
    }
  }

  async function handleLoadSampleCsv(mode: "add" | "replace") {
    setStatus(null);
    try {
      const response = await fetch("/fake-sample-deliveries.csv");
      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`);
      }
      await applyCsv(
        await response.text(),
        mode,
        "sample deliveries",
        "The sample CSV",
      );
    } catch (err) {
      setStatus(
        `Failed to load sample CSV: ${err instanceof Error ? err.message : "unknown error"}`,
      );
    }
  }

  function handleRemoveDelivery(deliveryId: string) {
    if (editingId === deliveryId) setEditingId(null);
    const removed = deliveries.find((d) => d.id === deliveryId);
    history.record();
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
    setStatus(
      `Removed ${removed?.recipientName || "the delivery"}. Undo brings it back.`,
    );
  }

  /** Said after every bulk delete: Undo only reaches back to the last
   * page load. */
  const UNDO_UNTIL_RELOAD = "Undo brings them back until the page is reloaded.";

  /** Names the locked groups a bulk delete left alone. */
  function keptLockedNote(count: number, names: string[]): string {
    const unique = [...new Set(names)];
    return `${plural(count, "delivery", "deliveries")} in ${unique.join(", ")} ${count === 1 ? "stays" : "stay"}: ${unique.length === 1 ? "that group is" : "those groups are"} locked.`;
  }

  /**
   * Deletes several deliveries after asking, leaving those in locked
   * groups alone. `what` describes them in the question ("picked
   * deliveries").
   */
  function deleteManyDeliveries(
    deliveryIds: string[],
    what: (count: number) => string,
  ) {
    const result = deleteDeliveries(
      { deliveries, routes, unassigned },
      deliveryIds,
    );
    const lockedNote =
      result.keptLocked.length > 0
        ? keptLockedNote(
            result.keptLocked.length,
            result.keptLocked.map((k) => k.route.name),
          )
        : "";
    if (result.removed.length === 0) {
      if (lockedNote) setStatus(`Nothing deleted. ${lockedNote}`);
      return;
    }
    if (
      !window.confirm(
        `Delete ${what(result.removed.length)}? They're removed from their groups and the delivery list.` +
          (lockedNote ? ` ${lockedNote}` : "") +
          ` ${UNDO_UNTIL_RELOAD}`,
      )
    ) {
      return;
    }
    history.record();
    setDeliveries(result.deliveries);
    setRoutes(result.routes);
    setUnassigned(result.unassigned);
    persist(result);
    const removedIds = new Set(result.removed.map((d) => d.id));
    setSelectedIds(
      (prev) => new Set([...prev].filter((id) => !removedIds.has(id))),
    );
    if (editingId && removedIds.has(editingId)) setEditingId(null);
    setStatus(
      `Deleted ${plural(result.removed.length, "delivery", "deliveries")}.` +
        (lockedNote ? ` ${lockedNote}` : "") +
        ` ${UNDO_UNTIL_RELOAD}`,
    );
  }

  function handleDeletePicked() {
    deleteManyDeliveries([...selectedIds], (n) =>
      plural(n, "picked delivery", "picked deliveries"),
    );
  }

  function handleDeleteAllUnassigned() {
    deleteManyDeliveries(
      unassigned.map((d) => d.id),
      (n) =>
        n === 1
          ? "the 1 delivery not in a group"
          : `all ${n} deliveries not in a group`,
    );
  }

  /**
   * Deletes the checked groups after asking. Locked groups stay. Returns
   * whether anything was deleted.
   */
  function handleDeleteGroups(
    routeIds: string[],
    fate: GroupDeliveriesFate,
  ): boolean {
    const result = deleteGroups(
      { deliveries, routes, unassigned },
      routeIds,
      fate,
    );
    const count = result.removedRoutes.length;
    if (count === 0) {
      if (result.keptLocked[0]) setStatus(lockedMessage(result.keptLocked[0]));
      return false;
    }
    const groups = plural(count, "group");
    const stops = plural(result.deliveryCount, "delivery", "deliveries");
    const lockedNote =
      result.keptLocked.length > 0
        ? ` ${result.keptLocked.map((r) => r.name).join(", ")} ${result.keptLocked.length === 1 ? "is" : "are"} locked and ${result.keptLocked.length === 1 ? "stays" : "stay"}.`
        : "";
    const question =
      fate === "delete"
        ? `Delete ${groups} and the ${stops} in them? The deliveries are removed from the delivery list too.`
        : result.deliveryCount > 0
          ? `Delete ${groups}? Their ${stops} will go back to Not in a group.`
          : `Delete ${groups}?`;
    if (!window.confirm(`${question}${lockedNote} ${UNDO_UNTIL_RELOAD}`)) {
      return false;
    }
    history.record();
    setDeliveries(result.deliveries);
    setRoutes(result.routes);
    setUnassigned(result.unassigned);
    persist(result);
    const removedRouteIds = new Set(result.removedRoutes.map((r) => r.id));
    if (selectedRouteId && removedRouteIds.has(selectedRouteId)) {
      setSelectedRouteId(null);
    }
    if (assignRouteId && removedRouteIds.has(assignRouteId)) {
      setAssignRouteId(null);
    }
    if (fate === "delete") {
      const ids = new Set(result.deliveries.map((d) => d.id));
      setSelectedIds((prev) => new Set([...prev].filter((id) => ids.has(id))));
      if (editingId && !ids.has(editingId)) setEditingId(null);
    }
    setStatus(
      (fate === "delete"
        ? `Deleted ${groups} and ${stops}.`
        : `Deleted ${groups}.` +
          (result.deliveryCount > 0
            ? ` ${stops} went back to Not in a group.`
            : "")) +
        lockedNote +
        ` ${UNDO_UNTIL_RELOAD}`,
    );
    return true;
  }

  /** Empties the plan: every delivery and every group, locked ones too. */
  function handleClearAll() {
    if (deliveries.length === 0 && routes.length === 0) {
      setStatus("The plan is already empty.");
      return;
    }
    const locked = routes.filter((r) => r.locked).length;
    if (
      !window.confirm(
        `Clear everything? All ${plural(deliveries.length, "delivery", "deliveries")} and ${plural(routes.length, "group")}` +
          (locked > 0 ? `, locked ones included,` : "") +
          ` are deleted. ${UNDO_UNTIL_RELOAD}`,
      )
    ) {
      return;
    }
    history.record();
    setDeliveries([]);
    setRoutes([]);
    setUnassigned([]);
    setSelectedRouteId(null);
    setAssignRouteId(null);
    setSelectedIds(new Set());
    setEditingId(null);
    persist({ deliveries: [], routes: [], unassigned: [] });
    setStatus(
      `Cleared ${plural(deliveries.length, "delivery", "deliveries")} and ${plural(routes.length, "group")}. ${UNDO_UNTIL_RELOAD}`,
    );
  }

  /** Shows an earlier (or later) plan. Edit pins stays on, and picked
   * deliveries stay picked, as long as they still exist in it. */
  function restoreSnapshot(snapshot: PlanSnapshot, message: string) {
    setDeliveries(snapshot.deliveries);
    setRoutes(snapshot.routes);
    setUnassigned(snapshot.unassigned);
    const ids = new Set(snapshot.deliveries.map((d) => d.id));
    setSelectedIds((prev) => new Set([...prev].filter((id) => ids.has(id))));
    const exists = (id: string | null) =>
      id !== null && snapshot.routes.some((r) => r.id === id && !r.locked);
    setAssignRouteId((id) => (exists(id) ? id : null));
    setSelectedRouteId((id) =>
      id !== null && snapshot.routes.some((r) => r.id === id) ? id : null,
    );
    persist(snapshot);
    setStatus(message);
  }

  function handleUndo() {
    const snapshot = history.undo();
    if (snapshot) restoreSnapshot(snapshot, "Undid the last change.");
  }

  function handleRedo() {
    const snapshot = history.redo();
    if (snapshot) restoreSnapshot(snapshot, "Redid the change.");
  }

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) anywhere but in a text box,
  // where they keep undoing typing. The ref keeps the listener on the
  // latest handlers without re-adding it every render.
  const shortcuts = useRef({ undo: handleUndo, redo: handleRedo });
  useEffect(() => {
    shortcuts.current = { undo: handleUndo, redo: handleRedo };
  });
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        isTourActive() ||
        !(e.ctrlKey || e.metaKey) ||
        document.querySelector("dialog[open]")
      )
        return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        shortcuts.current.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        shortcuts.current.redo();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Escape drops whatever is picked (the map also puts its tool down).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || isTourActive()) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      // A dialog or the edit panel closes first, on its own.
      if (document.querySelector("dialog[open], [aria-label='Edit delivery']"))
        return;
      setSelectedIds(new Set());
      setAssignRouteId(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleSettingsChange(next: Settings) {
    setSettings(next);
    persist({ settings: next });
  }

  const editingDelivery = deliveries.find((d) => d.id === editingId);
  const pickedBags = deliveries
    .filter((d) => selectedIds.has(d.id))
    .reduce((sum, d) => sum + bagsFor(d), 0);
  const hasRoutes = routes.length > 0;
  const notice = status && (
    <p
      role="status"
      className="flex items-start gap-2 rounded-lg bg-[#eef7f2] px-3 py-2.5 text-[13px] leading-5 text-[#24584a] [overflow-wrap:anywhere]"
    >
      <span className="mt-0.5">
        <Icon name="info" size={16} />
      </span>
      {status}
    </p>
  );

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Loading deliveries…
      </div>
    );
  }

  return (
    <div className="planner-shell" data-tour="workspace">
      <PlannerHeader>
        <nav
          aria-label="Plan actions"
          data-tour="plan-actions"
          className="plan-actions"
        >
          <HelpMenu />
          <div className="plan-history flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!history.canUndo}
              title="Undo (Ctrl+Z)"
              className="plan-button quiet"
            >
              <Icon name="undo" size={17} />
              <span className="max-md:sr-only">Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!history.canRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="plan-button quiet"
            >
              <Icon name="redo" size={17} />
              <span className="max-md:sr-only">Redo</span>
            </button>
          </div>
          {(
            [
              ["Print", "printer", "/print/routes", "plan-button"],
              ["Share", "send", "/share", "plan-button primary"],
            ] as const
          ).map(([label, icon, url, style]) => {
            const content = (
              <>
                <Icon name={icon} size={17} />
                {label}
              </>
            );
            return hasRoutes ? (
              <Link key={url} href={url} className={style}>
                {content}
              </Link>
            ) : (
              <button
                key={url}
                type="button"
                disabled
                title="Make a group first"
                className={style}
              >
                {content}
              </button>
            );
          })}
          {GOOGLE_SHEETS_ENABLED && (
            <>
              <button
                type="button"
                onClick={handleReloadFromSheet}
                disabled={!sheet || sheetBusy}
                title={sheet ? undefined : "Open a Google Sheet first"}
                className="plan-button"
              >
                {sheetBusy ? "Loading…" : "Reload from Sheets"}
              </button>
              <button
                type="button"
                onClick={() => setSaveDialogOpen(true)}
                disabled={!sheet || routes.length === 0 || saving}
                title={sheet ? undefined : "Open a Google Sheet first"}
                className="plan-button"
              >
                {saving ? "Saving…" : "Save to Sheets"}
              </button>
            </>
          )}
        </nav>
      </PlannerHeader>

      {creatingFor && (
        <CreateGroupDialog
          routes={routes}
          deliveryCount={creatingFor.length}
          bagCount={deliveries
            .filter((d) => creatingFor.includes(d.id))
            .reduce((sum, d) => sum + bagsFor(d), 0)}
          onCreate={handleConfirmCreateGroup}
          onCancel={() => setCreatingFor(null)}
        />
      )}

      {saveDialogOpen && sheet && (
        <SaveToSheetDialog
          sheet={sheet}
          routes={routes}
          deliveries={deliveries}
          onCancel={() => setSaveDialogOpen(false)}
          onSave={(mode, tabTitle) => void handleSave(mode, tabTitle)}
        />
      )}

      <div className="planner-width plan-overview">
        <div>
          <h1 className={display.className}>
            Delivery{" "}
            <span className="relative">
              workspace
              <svg
                aria-hidden="true"
                viewBox="0 0 180 9"
                className="absolute -bottom-0.5 left-0 w-full text-[#ffbd38]"
              >
                <path
                  fill="currentColor"
                  d="M1 6Q95 -4 178 5Q182 10 176 9Q100 3 3 9Q0 9 1 6"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-2 text-sm text-zinc-600 max-md:hidden">
            {assignRouteId
              ? "Tap pins to update this group, then choose Done."
              : selectedIds.size
                ? "Check the bag count, then create a group or move these stops."
                : !deliveries.length
                  ? "Add a delivery or import a list to get started."
                  : unassigned.length
                    ? "Pick nearby stops on the map to plan a volunteer’s route."
                    : "Every stop has a group. Review each route before sharing."}
          </p>
        </div>
        <PlanSummary routes={routes} unassigned={unassigned} />
      </div>
      <div className="planner-width plan-layout">
        <main className="plan-panel min-w-0 flex-1 self-start overflow-hidden">
          <Map
            fitKey={deliverySource}
            toolResetKey={toolResetKey}
            pantry={PANTRY}
            routes={routes}
            unassigned={unassigned}
            selectedRouteId={selectedRouteId}
            hiddenRouteIds={hiddenRouteIds}
            settings={settings}
            selectedIds={selectedIds}
            assignRoute={routes.find((r) => r.id === assignRouteId) ?? null}
            onDeliveriesMove={handleDeliveriesMove}
            onDeliveryAdd={handleAddDeliveryAt}
            onAssignClick={handleAssignClick}
            onExitAssign={() => setAssignRouteId(null)}
            onPick={handlePick}
            onTogglePick={handleTogglePick}
            onUndo={handleUndo}
            canUndo={history.canUndo}
            selectionBar={
              <BulkAssignBar
                count={selectedIds.size}
                bags={pickedBags}
                routes={routes}
                onMove={handleBulkMove}
                onClear={() => setSelectedIds(new Set())}
                onDelete={
                  settings.showBulkDelete ? handleDeletePicked : undefined
                }
              />
            }
            onRouteClick={(routeId) =>
              setSelectedRouteId((current) =>
                current === routeId ? null : routeId,
              )
            }
            onDeliverySelect={handleDeliverySelect}
            onDeliveryRemove={handleRemoveDelivery}
            onDeliveryEdit={setEditingId}
            editingDelivery={editingDelivery ?? null}
            onDeliveryMoveTo={handleMoveDeliveryTo}
            onSettingsChange={handleSettingsChange}
          />
        </main>

        <aside
          aria-label="Groups and deliveries"
          data-tour="groups-panel"
          className="plan-panel plan-groups"
        >
          <div className="group-content">
            <div
              data-tour="delivery-groups"
              className="flex items-center gap-2.5"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-[#f3eaff] text-[#7435ab]">
                <Icon name="route" />
              </span>
              <h2
                className={`${display.className} groups-title text-[1.38rem] leading-tight tracking-tight text-[#113d35]`}
              >
                Delivery groups
              </h2>
            </div>

            <div className="delivery-actions grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleAddDelivery}
                title="Type in an address, or tap Add on map to place a pin"
                className="plan-button"
              >
                <Icon name="plus" size={17} /> Add delivery
              </button>
              <button
                type="button"
                onClick={() => quickImportInput.current?.click()}
                title="Add deliveries from a CSV file"
                className="plan-button"
                data-tour="import-deliveries"
              >
                <Icon name="upload" size={16} />
                Import
              </button>
              <input
                ref={quickImportInput}
                type="file"
                accept=".csv,text/csv"
                aria-label="CSV file to add deliveries from"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // Cleared so picking the same file again still fires a change.
                  e.target.value = "";
                  if (file) void handleImportCsv(file, "add");
                }}
              />
            </div>

            {!editingDelivery && notice}

            {GOOGLE_SHEETS_ENABLED && sheetIssues.length > 0 && (
              <SheetIssuesPanel
                issues={sheetIssues}
                onDismiss={() => setSheetIssues([])}
              />
            )}

            <div className={hasRoutes ? "" : "first-group"}>
              {!hasRoutes && (
                <>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 48"
                    className="mx-auto mb-2 h-12"
                  >
                    <path
                      d="M16 38C17 51 75 43 68 29S46 36 65 35 97 28 103 20"
                      stroke="#835cb6"
                      strokeDasharray="3 5"
                      strokeLinecap="round"
                      strokeWidth="2"
                      fill="none"
                    />
                    <path
                      d="M16 37S4 25 4 17a12 12 0 1 1 24 0c0 8-12 20-12 20"
                      fill="#7948ad"
                    />
                    <circle cx="16" cy="17" r="4.5" fill="#fff" />
                    <path
                      d="M103 23S95 15 95 10a8 8 0 1 1 16 0c0 5-8 13-8 13"
                      fill="#e86829"
                    />
                    <circle cx="103" cy="10" r="3" fill="#fff" />
                  </svg>
                  <h3 className="font-bold tracking-tight text-[#392654]">
                    {selectedIds.size
                      ? "Ready to group these stops?"
                      : "Plan your first route"}
                  </h3>
                  <p className="mt-1 mb-3 text-[13px] leading-5 text-[#55446b]">
                    {selectedIds.size ? (
                      "Check how many bags your volunteer will carry, then choose how they’ll travel."
                    ) : (
                      <>
                        Use <strong>Select</strong> or <strong>Lasso</strong> to
                        pick nearby stops, or start a group and add pins as you
                        go.
                      </>
                    )}
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={() => handleCreateGroup()}
                className="plan-button primary w-full"
                data-tour="create-group"
              >
                <Icon name="plus" size={18} />
                {selectedIds.size > 0
                  ? `Create group (${selectedIds.size})`
                  : "Create group"}
              </button>
            </div>
            <RoutePanel
              routes={routes}
              selectedRouteId={selectedRouteId}
              assignRouteId={assignRouteId}
              selectedIds={selectedIds}
              focusedDeliveryId={focusedDelivery?.id}
              hiddenRouteIds={hiddenRouteIds}
              onToggleSelect={handleToggleSelect}
              onToggleAssign={handleToggleAssign}
              onToggleVisible={handleToggleRouteVisible}
              onSetAllVisible={handleSetAllRoutesVisible}
              onSelectRoute={setSelectedRouteId}
              onRenameRoute={handleRenameRoute}
              onChangeRouteType={handleChangeRouteType}
              onSetRouteCart={handleSetRouteCart}
              onMoveDelivery={handleMoveDelivery}
              onReorderStop={handleReorderStop}
              onAutoOrderRoute={handleAutoOrderRoute}
              onToggleRouteLock={handleToggleRouteLock}
              onDeleteRoute={handleDeleteGroup}
              bulkDelete={settings.showBulkDelete}
              onDeleteRoutes={handleDeleteGroups}
              directionsTrouble={Object.fromEntries(
                routes.flatMap((r) => {
                  const trouble = directionsTrouble[r.id];
                  return trouble && trouble.signature === stopSignature(r)
                    ? [[r.id, trouble]]
                    : [];
                }),
              )}
              onRetryDirections={(routeId) =>
                setDirectionsTrouble((prev) => {
                  const next = { ...prev };
                  delete next[routeId];
                  return next;
                })
              }
            />

            {(unassigned.length > 0 || hasRoutes) && (
              <UnassignedPanel
                deliveries={unassigned}
                selectedIds={selectedIds}
                focusedDeliveryId={focusedDelivery?.id}
                onToggleSelect={handleToggleSelect}
                onDrop={(payload, toIndex) =>
                  handleMoveDelivery(payload, UNASSIGNED_ROUTE_ID, toIndex)
                }
                onDeleteAll={
                  settings.showBulkDelete
                    ? handleDeleteAllUnassigned
                    : undefined
                }
              />
            )}
          </div>
          {/* Everything a volunteer doesn't need every time lives down
                here, folded away. */}
          <details
            className="plan-more"
            onToggle={({ currentTarget }) => {
              // The list and tools share the full panel height. Bring the
              // opened tools to the top without scrolling the map away.
              const panel = currentTarget.parentElement;
              if (panel && window.matchMedia("(min-width: 680px)").matches) {
                panel.scrollTop = currentTarget.open
                  ? currentTarget.offsetTop
                  : 0;
              }
            }}
          >
            <summary data-tour="more-tools">
              <Icon name="sliders" size={18} /> More tools
              <span className="ml-auto">
                <Icon name="down" size={17} />
              </span>
            </summary>
            <div className="space-y-3 bg-zinc-50 p-3">
              {GOOGLE_SHEETS_ENABLED && (
                <SheetConnectPanel
                  sheet={sheet}
                  pendingRef={pendingSheetRef}
                  configured={googleConfigured}
                  busy={sheetBusy}
                  onOpen={handleOpenSheet}
                  onChoose={handleChooseSheet}
                />
              )}
              <CsvImportPanel
                onImport={(file, mode) => void handleImportCsv(file, mode)}
              />
              <DeliveryTable
                deliveries={deliveries}
                routes={routes}
                unassigned={unassigned}
                onEdit={setEditingId}
                onAdd={handleAddDelivery}
                onRemove={handleRemoveDelivery}
              />
              <SuggestGroupsPanel
                settings={settings}
                onChange={handleSettingsChange}
                onSuggest={handleSuggestGroups}
                disabled={generating}
                busy={generating}
                hasGroups={hasRoutes}
              />
              <SettingsPanel
                settings={settings}
                onChange={handleSettingsChange}
              />
              <TestDataPanel
                onGenerate={handleGenerateTestData}
                onLoadSample={handleLoadSampleCsv}
                onClearAll={
                  settings.showBulkDelete ? handleClearAll : undefined
                }
              />
            </div>
          </details>
        </aside>

        {editingDelivery && (
          <DeliveryEditor
            delivery={editingDelivery}
            notice={notice}
            routeName={findRouteName(editingDelivery.id, routes, unassigned)}
            onUpdate={handleUpdateDelivery}
            onRemove={() => handleRemoveDelivery(editingDelivery.id)}
            onClose={() => setEditingId(null)}
            onLookUpAddress={() => void handleLookUpAddress(editingDelivery)}
          />
        )}
      </div>
    </div>
  );
}
