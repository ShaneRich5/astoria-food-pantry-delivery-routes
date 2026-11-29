"use client";

import { Fragment, useEffect, useState } from "react";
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
import { MapClickHandler } from "@/components/map-click-handler";
import { MapLassoSelect } from "@/components/map-lasso-select";
import { PantryMarker } from "@/components/pantry-marker";
import { milesToMeters } from "@/lib/distance";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";
import type { Delivery, Pantry, Route, Settings } from "@/lib/types";
import {
  BIKE_RADIUS_COLOR,
  UNASSIGNED_COLOR,
  WALK_RADIUS_COLOR,
} from "@/lib/colors";
import "leaflet/dist/leaflet.css";

interface MapProps {
  pantry: Pantry;
  routes: Route[];
  unassigned: Delivery[];
  selectedRouteId: string | null;
  /** Routes left off the map. */
  hiddenRouteIds: Set<string>;
  settings: Settings;
  selectedIds: Set<string>;
  /** Route in "add from map" mode; clicking pins moves them into it. */
  assignRoute: Route | null;
  onDeliveryMove: (delivery: Delivery) => void;
  onDeliveryAdd: (latitude: number, longitude: number) => void;
  onAssignClick: (deliveryId: string) => void;
  onExitAssign: () => void;
  onLassoSelect: (deliveryIds: string[]) => void;
  /** Clicking a route's line selects it, like clicking its card. */
  onRouteClick: (routeId: string) => void;
  /** Clicking a pin brings its row in the sidebar into view. */
  onDeliverySelect: (deliveryId: string) => void;
  onDeliveryRemove: (deliveryId: string) => void;
  /** Opens the delivery's edit panel from its pin's popup. */
  onDeliveryEdit: (deliveryId: string) => void;
  /** The delivery open in the edit panel, kept in view. */
  editingDelivery: Delivery | null;
  /** The pin popup's "Move to" picker. */
  onDeliveryMoveTo: (deliveryId: string, target: BulkTarget) => void;
  /** The map's own "Move pins" and "Add pins" toggles change settings. */
  onSettingsChange: (settings: Settings) => void;
}

function toolbarButtonClass(active: boolean): string {
  return `rounded px-3 py-1.5 text-xs font-medium shadow ${
    active
      ? "bg-zinc-900 text-white"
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
  onDeliveryMove,
  onDeliveryAdd,
  onAssignClick,
  onExitAssign,
  onLassoSelect,
  onRouteClick,
  onDeliverySelect,
  onDeliveryRemove,
  onDeliveryEdit,
  editingDelivery,
  onDeliveryMoveTo,
  onSettingsChange,
}: MapProps) {
  const [lassoMode, setLassoMode] = useState(false);

  useEffect(() => {
    const container = document.querySelector(".leaflet-container");
    if (container instanceof HTMLElement) {
      container.style.zIndex = "0";
    }
  }, []);

  const assigning = assignRoute !== null;
  // Adding from the map needs every pin clickable, so it overrides solo view.
  const soloRouteId =
    settings.showSelectedRouteOnly && !assigning ? selectedRouteId : null;
  // Routes hidden by hand stay hidden while adding from the map, apart from
  // the route being filled.
  const visibleRoutes = soloRouteId
    ? routes.filter((r) => r.id === soloRouteId)
    : routes.filter(
        (r) => !hiddenRouteIds.has(r.id) || r.id === assignRoute?.id,
      );
  const allDeliveries = [
    ...visibleRoutes.flatMap((r) => r.stops.map((s) => s.delivery)),
    ...unassigned,
  ];

  const dragEnabled = settings.dragDeliveriesOnMap && !assigning && !lassoMode;
  const addEnabled = settings.clickMapToAddDelivery && !assigning && !lassoMode;
  // While adding deliveries, a click on a route places a pin there instead.
  const routeClickEnabled = !assigning && !lassoMode && !addEnabled;

  return (
    <div className="relative h-full w-full">
      <div className="pointer-events-none absolute left-14 top-3 z-[1000] flex max-w-[70%] flex-col gap-1">
        {assignRoute && (
          <div className="pointer-events-auto flex items-center gap-2 rounded bg-zinc-900 px-3 py-2 text-xs text-white shadow">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: assignRoute.color }}
            />
            <span>
              Tap pins to add them to <strong>{assignRoute.name}</strong>. Tap
              one of its own pins to take it out.
            </span>
            <button
              type="button"
              onClick={onExitAssign}
              className="rounded bg-white px-2 py-0.5 font-medium text-zinc-900"
            >
              Done
            </button>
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
        {lassoMode && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Drag a box around deliveries to select them
          </div>
        )}
      </div>

      <div
        aria-label="Map key"
        className="pointer-events-none absolute bottom-6 right-3 z-[1000] hidden space-y-1 sm:block rounded bg-white/90 px-2 py-1.5 text-xs text-zinc-600 shadow"
      >
        <div className="flex items-center gap-2">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
            style={{ background: "#2563eb" }}
          >
            1
          </span>
          In a group (number = stop order)
        </div>
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full bg-white"
            style={{ boxShadow: `inset 0 0 0 3px ${UNASSIGNED_COLOR}` }}
          />
          Not in a group yet
        </div>
      </div>

      {(settings.showWalkRadius || settings.showBikeRadius) && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] space-y-1 rounded bg-white/90 px-2 py-1.5 text-xs text-zinc-600 shadow">
          {settings.showWalkRadius && (
            <div className="flex items-center gap-2">
              <svg width="20" height="4" aria-hidden="true">
                <line
                  x1="0"
                  y1="2"
                  x2="20"
                  y2="2"
                  stroke={WALK_RADIUS_COLOR}
                  strokeWidth="2"
                />
              </svg>
              Walk radius · {settings.walkRadiusMiles} mi
            </div>
          )}
          {settings.showBikeRadius && (
            <div className="flex items-center gap-2">
              <svg width="20" height="4" aria-hidden="true">
                <line
                  x1="0"
                  y1="2"
                  x2="20"
                  y2="2"
                  stroke={BIKE_RADIUS_COLOR}
                  strokeWidth="2"
                  strokeDasharray="5 3"
                />
              </svg>
              Bike radius · {settings.bikeRadiusMiles} mi
            </div>
          )}
        </div>
      )}

      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => setLassoMode((v) => !v)}
          aria-pressed={lassoMode}
          title="Or hold Shift and drag"
          className={toolbarButtonClass(lassoMode)}
        >
          {lassoMode ? "Done selecting" : "Select area"}
        </button>
        <button
          type="button"
          onClick={() => {
            setLassoMode(false);
            onSettingsChange({
              ...settings,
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
            setLassoMode(false);
            onSettingsChange({
              ...settings,
              clickMapToAddDelivery: !settings.clickMapToAddDelivery,
            });
          }}
          aria-pressed={settings.clickMapToAddDelivery}
          title="Tap the map to add a delivery there"
          className={toolbarButtonClass(settings.clickMapToAddDelivery)}
        >
          {settings.clickMapToAddDelivery ? "Done adding" : "Add on map"}
        </button>
      </div>

      <MapContainer
        // Every route starts and ends at the pantry, so open there rather
        // than at the average of all the stops.
        center={[pantry.latitude, pantry.longitude]}
        zoom={14}
        boxZoom={false}
        className={`h-full w-full rounded-lg ${addEnabled ? "[&_.leaflet-container]:cursor-crosshair" : ""}`}
        scrollWheelZoom
      >
        {/* Grayscale tiles so the colored routes don't blend into the
            red/orange/yellow road styling of the standard OSM tiles. */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="brightness-110 grayscale"
        />

        <MapAutoResize keepInView={editingDelivery} />
        <MapClickHandler enabled={addEnabled} onAdd={onDeliveryAdd} />
        <MapLassoSelect
          active={lassoMode}
          points={allDeliveries}
          onSelect={onLassoSelect}
        />

        {/* The radius circles are guides only: not interactive, so they
            don't show a pointer cursor over most of the map or hide the
            crosshair when adding deliveries. */}
        {settings.showBikeRadius && (
          <Circle
            center={[pantry.latitude, pantry.longitude]}
            radius={milesToMeters(settings.bikeRadiusMiles)}
            interactive={false}
            pathOptions={{
              color: BIKE_RADIUS_COLOR,
              fillColor: BIKE_RADIUS_COLOR,
              fillOpacity: 0.06,
              weight: 2,
              dashArray: "8 6",
            }}
          />
        )}
        {settings.showWalkRadius && (
          <Circle
            center={[pantry.latitude, pantry.longitude]}
            radius={milesToMeters(settings.walkRadiusMiles)}
            interactive={false}
            pathOptions={{
              color: WALK_RADIUS_COLOR,
              fillColor: WALK_RADIUS_COLOR,
              fillOpacity: 0.05,
              weight: 2,
            }}
          />
        )}

        <PantryMarker pantry={pantry} />

        {visibleRoutes.map((route) => {
          const focusId = assignRoute?.id ?? selectedRouteId;
          const opacity = routeOpacity(route.id, focusId);
          const positions: [number, number][] = route.geometry?.path ?? [
            [pantry.latitude, pantry.longitude],
            ...route.stops.map(
              (s) =>
                [s.delivery.latitude, s.delivery.longitude] as [number, number],
            ),
          ];

          return (
            <Fragment key={route.id}>
              {/* White casing keeps each line readable over streets and
                  where routes cross. It's also the click target: wider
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
              {route.stops.map((stop) => (
                <DraggableDeliveryMarker
                  key={stop.delivery.id}
                  delivery={stop.delivery}
                  color={route.color}
                  size={focusId === route.id ? 22 : 18}
                  opacity={assigning ? Math.max(opacity, 0.6) : opacity}
                  draggable={dragEnabled}
                  highlighted={selectedIds.has(stop.delivery.id)}
                  label={stop.order}
                  popupTitle={`${route.name}, stop ${stop.order}`}
                  onMove={onDeliveryMove}
                  onDelete={() => onDeliveryRemove(stop.delivery.id)}
                  onEdit={() => onDeliveryEdit(stop.delivery.id)}
                  moveTo={{
                    routes,
                    currentRouteId: route.id,
                    onMove: (target) =>
                      onDeliveryMoveTo(stop.delivery.id, target),
                  }}
                  onClick={
                    assigning
                      ? () => onAssignClick(stop.delivery.id)
                      : undefined
                  }
                  onSelect={() => onDeliverySelect(stop.delivery.id)}
                />
              ))}
            </Fragment>
          );
        })}

        {unassigned.map((delivery) => (
          <DraggableDeliveryMarker
            key={delivery.id}
            delivery={delivery}
            color={UNASSIGNED_COLOR}
            hollow
            size={assigning ? 20 : 18}
            opacity={1}
            draggable={dragEnabled}
            highlighted={selectedIds.has(delivery.id)}
            popupTitle="Not in a group"
            onMove={onDeliveryMove}
            onDelete={() => onDeliveryRemove(delivery.id)}
            onEdit={() => onDeliveryEdit(delivery.id)}
            moveTo={{
              routes,
              currentRouteId: UNASSIGNED_ROUTE_ID,
              onMove: (target) => onDeliveryMoveTo(delivery.id, target),
            }}
            onClick={assigning ? () => onAssignClick(delivery.id) : undefined}
            onSelect={() => onDeliverySelect(delivery.id)}
          />
        ))}
      </MapContainer>
    </div>
  );
}
