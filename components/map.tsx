"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { DomEvent } from "leaflet";
import {
  Circle,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
} from "react-leaflet";
import type { BulkTarget } from "@/components/bulk-assign-bar";
import { DraggableDeliveryMarker } from "@/components/draggable-delivery-marker";
import { MapAutoResize } from "@/components/map-auto-resize";
import { MapFitToDeliveries } from "@/components/map-fit-to-deliveries";
import { MapClickHandler } from "@/components/map-click-handler";
import {
  MapSelectionTools,
  type SelectionTool,
} from "@/components/map-selection-tools";
import { PantryMarker } from "@/components/pantry-marker";
import { RadiusGuidesControl } from "@/components/radius-guides-control";
import { StackMarker } from "@/components/stack-marker";
import { UNASSIGNED_COLOR } from "@/lib/colors";
import { milesToMeters } from "@/lib/distance";
import { plural, routeBags } from "@/lib/planTotals";
import { shownGuides } from "@/lib/radiusGuides";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";
import {
  idsInPolygon,
  stackPins,
  type LatLngTuple,
  type PinStack,
} from "@/lib/selection";
import { returnsToPantry } from "@/lib/types";
import type { Delivery, Pantry, Route, Settings } from "@/lib/types";
import "leaflet/dist/leaflet.css";

interface MapProps {
  pantry: Pantry;
  routes: Route[];
  unassigned: Delivery[];
  selectedRouteId: string | null;
  /** Groups left off the map. */
  hiddenRouteIds: Set<string>;
  settings: Settings;
  selectedIds: Set<string>;
  /** The group in Edit pins mode; tapping pins moves them in or out. */
  assignRoute: Route | null;
  /** Pins dragged to a new spot (several when a shared pin moves). */
  onDeliveriesMove: (deliveries: Delivery[]) => void;
  onDeliveryAdd: (latitude: number, longitude: number) => void;
  /** A tap in Edit pins mode, on one pin or a shared one. */
  onAssignClick: (deliveryIds: string[]) => void;
  onExitAssign: () => void;
  /** Adds deliveries to the picked ones (a drawn shape). */
  onPick: (deliveryIds: string[]) => void;
  /** Picks deliveries, or un-picks them if they all already are (a tap). */
  onTogglePick: (deliveryIds: string[]) => void;
  onClearPicked: () => void;
  /** Clicking a group's line opens it, like clicking its card. */
  onRouteClick: (routeId: string) => void;
  /** Clicking a pin brings its row in the side panel into view. */
  onDeliverySelect: (deliveryId: string) => void;
  onDeliveryRemove: (deliveryId: string) => void;
  /** Opens a delivery's edit panel from its pin's popup. */
  onDeliveryEdit: (deliveryId: string) => void;
  /** The delivery open in the edit panel, kept in view. */
  editingDelivery: Delivery | null;
  /** A pin popup's "Move to" picker. */
  onDeliveryMoveTo: (deliveryId: string, target: BulkTarget) => void;
  /** The map's own toggles (moving and adding pins, distance rings)
   * change settings. */
  onSettingsChange: (settings: Settings) => void;
  /** Shown over the top of the map while deliveries are picked. */
  selectionBar?: ReactNode;
  /** Undo, offered right in the Edit pins banner for a mis-tap. */
  onUndo: () => void;
  canUndo: boolean;
  /** Changes when a different set of deliveries is loaded, to refit the map. */
  fitKey: string;
  /** Bumped when a group is made from picked pins, which puts the Select
   * tool down. */
  toolResetKey: number;
}

const TOOL_HELP: Record<SelectionTool, string> = {
  tap: "Tap pins to pick them. Tap again to un-pick.",
  lasso: "Draw around deliveries with your finger or mouse.",
  box: "Drag a box around deliveries.",
  shape:
    "Tap the map to drop corners. Tap the first corner, or Finish, to pick what's inside.",
};

const TOOL_LABEL: Record<SelectionTool, string> = {
  tap: "Tap pins",
  lasso: "Draw around",
  box: "Box",
  shape: "Corners (shape)",
};

function toolbarButtonClass(active: boolean): string {
  return `min-h-9 rounded-md border border-zinc-200 px-2 py-1.5 text-[11px] font-medium ${
    active
      ? "bg-teal-700 text-white"
      : "bg-white text-zinc-700 hover:bg-zinc-50"
  }`;
}

function routeOpacity(routeId: string, selectedRouteId: string | null): number {
  if (!selectedRouteId || selectedRouteId === routeId) return 1;
  return 0.25;
}

export function Map({
  pantry,
  routes,
  unassigned,
  selectedRouteId,
  hiddenRouteIds,
  settings,
  selectedIds,
  assignRoute,
  onDeliveriesMove,
  onDeliveryAdd,
  onAssignClick,
  onExitAssign,
  onPick,
  onTogglePick,
  onClearPicked,
  onRouteClick,
  onDeliverySelect,
  onDeliveryRemove,
  onDeliveryEdit,
  editingDelivery,
  onDeliveryMoveTo,
  onSettingsChange,
  selectionBar,
  onUndo,
  canUndo,
  fitKey,
  toolResetKey,
}: MapProps) {
  const [tool, setTool] = useState<SelectionTool | null>(null);
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const [shapeCorners, setShapeCorners] = useState<LatLngTuple[]>([]);

  // The Select tool goes down when a group is made from picked pins and
  // when Edit pins starts, so it doesn't come back after Done.
  const [seenResetKey, setSeenResetKey] = useState(toolResetKey);
  const [wasAssigning, setWasAssigning] = useState(assignRoute !== null);
  if (
    seenResetKey !== toolResetKey ||
    wasAssigning !== (assignRoute !== null)
  ) {
    setSeenResetKey(toolResetKey);
    setWasAssigning(assignRoute !== null);
    if (seenResetKey !== toolResetKey || assignRoute !== null) {
      setTool(null);
      setShapeCorners([]);
      setToolMenuOpen(false);
    }
  }

  useEffect(() => {
    const container = document.querySelector(".leaflet-container");
    if (container instanceof HTMLElement) {
      container.style.zIndex = "0";
    }
  }, []);

  function chooseTool(next: SelectionTool | null) {
    setTool(next);
    setShapeCorners([]);
    setToolMenuOpen(false);
    if (next) {
      onExitAssign();
      onSettingsChange({
        ...settings,
        dragDeliveriesOnMap: false,
        clickMapToAddDelivery: false,
      });
    }
  }

  // Escape puts the tool down and drops a half-drawn shape.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setToolMenuOpen(false);
      setShapeCorners((corners) => {
        if (corners.length === 0) setTool(null);
        return [];
      });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const assigning = assignRoute !== null;
  // Starting Edit pins puts the selection tool down.
  const activeTool = assigning ? null : tool;
  // Adding from the map needs every pin clickable, so it overrides solo view.
  const soloRouteId =
    settings.showSelectedRouteOnly && !assigning ? selectedRouteId : null;
  // Groups hidden by hand stay hidden while editing pins, apart from the
  // group being edited.
  const visibleRoutes = soloRouteId
    ? routes.filter((r) => r.id === soloRouteId)
    : routes.filter(
        (r) => !hiddenRouteIds.has(r.id) || r.id === assignRoute?.id,
      );
  const stacks = stackPins(visibleRoutes, unassigned);
  const pickable = stacks.flatMap((s) => s.members.map((m) => m.delivery));

  const dragEnabled =
    settings.dragDeliveriesOnMap && !assigning && activeTool === null;
  const addEnabled =
    settings.clickMapToAddDelivery && !assigning && activeTool === null;
  // While adding deliveries, a click on a line places a pin there instead.
  const routeClickEnabled = !assigning && activeTool === null && !addEnabled;
  const focusId = assignRoute?.id ?? selectedRouteId;

  function finishShape() {
    const ids = idsInPolygon(pickable, shapeCorners);
    if (ids.length > 0) onPick(ids);
    setShapeCorners([]);
  }

  /** What a tap on a pin does, given the mode the map is in. */
  function tapHandler(ids: string[]): (() => void) | undefined {
    if (assigning) return () => onAssignClick(ids);
    if (activeTool) return () => onTogglePick(ids);
    return undefined;
  }

  function stackOpacity(stack: PinStack): number {
    return Math.max(
      ...stack.members.map((m) => {
        if (!m.route) return 1;
        // While editing pins, locked groups' pins fade further: tapping
        // them does nothing.
        if (assigning && m.route.locked && m.route.id !== focusId) return 0.3;
        if (assigning) return Math.max(routeOpacity(m.route.id, focusId), 0.6);
        return routeOpacity(m.route.id, focusId);
      }),
    );
  }

  function renderPin(stack: PinStack) {
    const ids = stack.members.map((m) => m.delivery.id);
    const picked = ids.every((id) => selectedIds.has(id));
    const inFocus = stack.members.some((m) => m.route?.id === focusId);
    const opacity = stackOpacity(stack);

    if (stack.members.length > 1) {
      return (
        <StackMarker
          key={stack.key}
          stack={stack}
          routes={routes}
          size={inFocus ? 26 : 22}
          opacity={opacity}
          draggable={dragEnabled}
          highlighted={picked}
          onClick={tapHandler(ids)}
          onMove={onDeliveriesMove}
          onEdit={onDeliveryEdit}
          onMoveTo={onDeliveryMoveTo}
        />
      );
    }

    const [{ delivery, route, order }] = stack.members;
    return (
      <DraggableDeliveryMarker
        key={stack.key}
        delivery={delivery}
        color={route?.color ?? UNASSIGNED_COLOR}
        hollow={!route}
        size={inFocus ? 22 : route ? 18 : assigning ? 20 : 18}
        opacity={opacity}
        draggable={dragEnabled}
        highlighted={picked}
        label={order ?? undefined}
        popupTitle={route ? `${route.name}, stop ${order}` : "Not in a group"}
        onMove={(moved) => onDeliveriesMove([moved])}
        onDelete={() => onDeliveryRemove(delivery.id)}
        onEdit={() => onDeliveryEdit(delivery.id)}
        moveTo={{
          routes,
          currentRouteId: route?.id ?? UNASSIGNED_ROUTE_ID,
          onMove: (target) => onDeliveryMoveTo(delivery.id, target),
        }}
        onClick={tapHandler(ids)}
        onSelect={() => onDeliverySelect(delivery.id)}
      />
    );
  }

  return (
    <div className="relative flex w-full flex-col bg-white">
      <div className="relative z-[1000] flex shrink-0 flex-wrap items-center gap-1.5 border-b border-zinc-200 bg-white p-2">
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              activeTool ? chooseTool(null) : setToolMenuOpen((v) => !v)
            }
            aria-expanded={activeTool ? undefined : toolMenuOpen}
            aria-pressed={activeTool !== null}
            className={toolbarButtonClass(activeTool !== null)}
          >
            {activeTool ? "Done selecting" : "Select"}
          </button>
          {toolMenuOpen && !activeTool && (
            <div
              role="menu"
              aria-label="Ways to select"
              className="absolute left-0 top-full mt-1 w-40 overflow-hidden rounded bg-white text-xs shadow-lg"
            >
              {(Object.keys(TOOL_LABEL) as SelectionTool[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="menuitem"
                  onClick={() => chooseTool(option)}
                  className="block w-full px-3 py-2 text-left hover:bg-zinc-100"
                >
                  {TOOL_LABEL[option]}
                </button>
              ))}
            </div>
          )}
        </div>
        {(
          [
            ["lasso", "Lasso"],
            ["shape", "Polygon"],
            ["box", "Box"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={activeTool === value}
            onClick={() => chooseTool(activeTool === value ? null : value)}
            className={toolbarButtonClass(activeTool === value)}
          >
            {label}
          </button>
        ))}
        {selectedIds.size > 0 && !activeTool && (
          <button
            type="button"
            onClick={onClearPicked}
            className={toolbarButtonClass(false)}
          >
            Clear picked
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            chooseTool(null);
            onSettingsChange({
              ...settings,
              clickMapToAddDelivery: false,
              dragDeliveriesOnMap: !settings.dragDeliveriesOnMap,
            });
          }}
          aria-pressed={settings.dragDeliveriesOnMap}
          title="Drag pins to where deliveries really are"
          className={toolbarButtonClass(settings.dragDeliveriesOnMap)}
        >
          {settings.dragDeliveriesOnMap ? "Done moving" : "Move pins"}
        </button>
        <button
          type="button"
          onClick={() => {
            chooseTool(null);
            onSettingsChange({
              ...settings,
              dragDeliveriesOnMap: false,
              clickMapToAddDelivery: !settings.clickMapToAddDelivery,
            });
          }}
          aria-pressed={settings.clickMapToAddDelivery}
          title="Tap the map to add a delivery there"
          className={toolbarButtonClass(settings.clickMapToAddDelivery)}
        >
          {settings.clickMapToAddDelivery ? "Done adding" : "Add on map"}
        </button>
        <button
          type="button"
          aria-pressed={
            !activeTool && !assigning && !dragEnabled && !addEnabled
          }
          onClick={() => {
            chooseTool(null);
            onExitAssign();
            onSettingsChange({
              ...settings,
              dragDeliveriesOnMap: false,
              clickMapToAddDelivery: false,
            });
          }}
          className={toolbarButtonClass(
            !activeTool && !assigning && !dragEnabled && !addEnabled,
          )}
        >
          Pan
        </button>
      </div>

      {/* Interaction instructions stay in the page flow, clear of pins. */}
      <div className="flex shrink-0 flex-col items-stretch gap-1 empty:hidden">
        {assignRoute && (
          <div
            role="region"
            aria-label={`Editing ${assignRoute.name}`}
            className="pointer-events-auto flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs text-white shadow"
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: assignRoute.color }}
            />
            <span>
              <strong>Editing {assignRoute.name}</strong> ·{" "}
              {plural(assignRoute.stops.length, "stop")} ·{" "}
              {plural(routeBags(assignRoute), "bag")}
              {/* Short on a phone, where the banner takes map space. */}
              <span className="block text-zinc-300 sm:hidden">
                Tap a pin to add it or take it out.
              </span>
              <span className="hidden text-zinc-300 sm:block">
                Tap a pin to add it. Tap one of its own pins to take it out. A
                pin in another group moves over; locked groups stay put.
              </span>
            </span>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="rounded border border-white/40 px-2 py-0.5 font-medium disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={onExitAssign}
              className="rounded bg-white px-2 py-0.5 font-medium text-zinc-900"
            >
              Done
            </button>
          </div>
        )}
        {activeTool && (
          <div
            role="status"
            className="pointer-events-auto flex flex-wrap items-center gap-2 rounded bg-white px-3 py-2 text-xs text-zinc-700 shadow"
          >
            <span>{TOOL_HELP[activeTool]}</span>
            {activeTool === "shape" && (
              <>
                <button
                  type="button"
                  onClick={finishShape}
                  disabled={shapeCorners.length < 3}
                  className="rounded bg-zinc-900 px-2 py-0.5 font-medium text-white disabled:opacity-40"
                >
                  Finish
                </button>
                {shapeCorners.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShapeCorners([])}
                    className="rounded border border-zinc-300 px-2 py-0.5 font-medium"
                  >
                    Start over
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {dragEnabled && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Drag pins to where deliveries really are
          </div>
        )}
        {addEnabled && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Tap the map to add a delivery there
          </div>
        )}
        {settings.showSelectedRouteOnly && !assigning && !selectedRouteId && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Open a group to show it on its own
          </div>
        )}
        {routes.length > 0 && visibleRoutes.length === 0 && !soloRouteId && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            All groups are hidden. Pick the ones to show in the group list.
          </div>
        )}
      </div>

      {/* Give Leaflet an explicit height at every breakpoint. */}
      <div className="relative h-[48dvh] min-h-[340px] max-h-[640px] min-[680px]:aspect-[640/460] min-[680px]:h-auto">
        <MapContainer
          // Opens at the pantry; MapFitToDeliveries then fits the stops.
          center={[pantry.latitude, pantry.longitude]}
          zoom={14}
          boxZoom={false}
          className={`absolute inset-0 ${addEnabled ? "[&_.leaflet-container]:cursor-crosshair" : ""}`}
          scrollWheelZoom
        >
          {/* Standard color tiles: preserve readable roads, parks and water. */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={19}
            referrerPolicy="strict-origin-when-cross-origin"
            updateWhenIdle
            keepBuffer={0}
          />

          <MapFitToDeliveries
            points={[
              [pantry.latitude, pantry.longitude],
              ...routes.flatMap((r) =>
                r.stops.map(
                  (s) =>
                    [s.delivery.latitude, s.delivery.longitude] as LatLngTuple,
                ),
              ),
              ...unassigned.map(
                (d) => [d.latitude, d.longitude] as LatLngTuple,
              ),
            ]}
            fitKey={fitKey}
          />
          <MapAutoResize keepInView={editingDelivery} />
          <MapClickHandler enabled={addEnabled} onAdd={onDeliveryAdd} />
          <MapSelectionTools
            tool={activeTool}
            points={pickable}
            onSelect={onPick}
            shapeCorners={shapeCorners}
            onShapeCornersChange={setShapeCorners}
            onFinishShape={finishShape}
          />

          {/* The distance rings are guides only: not interactive, so they
            don't show a pointer cursor over most of the map or hide the
            crosshair when adding deliveries. Largest first, so smaller
            rings draw on top. */}
          {shownGuides(settings)
            .sort((x, y) => y.miles - x.miles)
            .map((guide) => (
              <Circle
                key={guide.id}
                center={[pantry.latitude, pantry.longitude]}
                radius={milesToMeters(guide.miles)}
                interactive={false}
                pathOptions={{
                  color: guide.color,
                  fillColor: guide.color,
                  fillOpacity: 0.04,
                  weight: 2,
                  dashArray: guide.dashArray,
                }}
              />
            ))}

          <PantryMarker pantry={pantry} />

          {visibleRoutes.map((route) => {
            const opacity = routeOpacity(route.id, focusId);
            const positions: [number, number][] = route.geometry?.path ?? [
              [pantry.latitude, pantry.longitude],
              ...route.stops.map(
                (s) =>
                  [s.delivery.latitude, s.delivery.longitude] as [
                    number,
                    number,
                  ],
              ),
              // Walkers with a cart bring it back.
              ...(returnsToPantry(route)
                ? [[pantry.latitude, pantry.longitude] as [number, number]]
                : []),
            ];

            return (
              <Fragment key={route.id}>
                {/* White casing keeps each line readable over streets and
                  where lines cross. It's also the click target: wider
                  than the line, which lets clicks through to it. */}
                <Polyline
                  positions={positions}
                  pathOptions={{
                    color: "#ffffff",
                    weight: (focusId === route.id ? 7 : 5) + 4,
                    opacity,
                  }}
                  eventHandlers={{
                    click: (e) => {
                      if (!routeClickEnabled) return;
                      // Don't let the map treat it as a click on empty space.
                      DomEvent.stopPropagation(e);
                      onRouteClick(route.id);
                    },
                  }}
                >
                  {/* Always mounted: Leaflet leaves a focus listener behind when a
                    tooltip is unbound, and it throws on the next click. */}
                  <Tooltip sticky>
                    {route.name} · {route.stops.length} stop
                    {route.stops.length === 1 ? "" : "s"}
                  </Tooltip>
                </Polyline>
                <Polyline
                  positions={positions}
                  interactive={false}
                  pathOptions={{
                    color: route.color,
                    weight: focusId === route.id ? 7 : 5,
                    opacity,
                  }}
                />
              </Fragment>
            );
          })}

          {stacks.map(renderPin)}
        </MapContainer>
      </div>
      <p className="border-t border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
        Tap a pin to see a delivery. Use Select or draw around pins to move them
        together.
      </p>
      <div
        aria-label="Map key"
        className="flex flex-wrap gap-x-4 gap-y-2 border-b border-zinc-200 bg-white px-3 py-2 text-[11px] text-zinc-600"
      >
        <div className="flex items-center gap-2">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
            style={{ background: "#2563eb" }}
          >
            1
          </span>
          Group color · stop order
        </div>
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full bg-white"
            style={{ boxShadow: `inset 0 0 0 3px ${UNASSIGNED_COLOR}` }}
          />
          Unassigned
        </div>
        <div className="flex items-center gap-2">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold"
            style={{
              background: `conic-gradient(#2563eb 0 50%, ${UNASSIGNED_COLOR} 50% 100%)`,
            }}
          >
            <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-white text-[7px]">
              2
            </span>
          </span>
          Shared address
        </div>
      </div>

      {selectionBar}
      <RadiusGuidesControl settings={settings} onChange={onSettingsChange} />
    </div>
  );
}
