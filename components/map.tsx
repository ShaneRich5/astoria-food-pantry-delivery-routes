"use client";

import { DivIcon } from "leaflet";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet";
import { DraggableDeliveryMarker } from "@/components/draggable-delivery-marker";
import { MapClickHandler } from "@/components/map-click-handler";
import { MapLassoSelect } from "@/components/map-lasso-select";
import { milesToMeters } from "@/lib/distance";
import type { Delivery, Pantry, Route, Settings } from "@/lib/types";
import {
  BIKE_RADIUS_COLOR,
  PANTRY_COLOR,
  UNASSIGNED_COLOR,
} from "@/lib/colors";
import "leaflet/dist/leaflet.css";

const PANTRY_PIN_SIZE = 30;

/** A teardrop pin (not a plain dot) so the pantry never reads as just
 * another delivery stop. */
function createPantryIcon(): DivIcon {
  return new DivIcon({
    className: "",
    html: `<div style="
      width: ${PANTRY_PIN_SIZE}px;
      height: ${PANTRY_PIN_SIZE}px;
      transform: rotate(-45deg);
      border-radius: 50% 50% 50% 0;
      background: ${PANTRY_COLOR};
      border: 2px solid white;
      box-shadow: 0 1px 4px rgba(0,0,0,0.45);
      display: flex;
      align-items: center;
      justify-content: center;
    "><span style="
        transform: rotate(45deg);
        color: white;
        font: 700 13px system-ui, sans-serif;
      ">P</span></div>`,
    iconSize: [PANTRY_PIN_SIZE, PANTRY_PIN_SIZE],
    iconAnchor: [PANTRY_PIN_SIZE / 2, PANTRY_PIN_SIZE],
  });
}

interface MapProps {
  pantry: Pantry;
  routes: Route[];
  unassigned: Delivery[];
  selectedRouteId: string | null;
  settings: Settings;
  selectedIds: Set<string>;
  /** Route in "add from map" mode; clicking pins moves them into it. */
  assignRoute: Route | null;
  onDeliveryMove: (delivery: Delivery) => void;
  onDeliveryAdd: (latitude: number, longitude: number) => void;
  onAssignClick: (deliveryId: string) => void;
  onExitAssign: () => void;
  onLassoSelect: (deliveryIds: string[]) => void;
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
  settings,
  selectedIds,
  assignRoute,
  onDeliveryMove,
  onDeliveryAdd,
  onAssignClick,
  onExitAssign,
  onLassoSelect,
}: MapProps) {
  const [lassoMode, setLassoMode] = useState(false);
  const pantryIcon = useMemo(() => createPantryIcon(), []);

  useEffect(() => {
    const container = document.querySelector(".leaflet-container");
    if (container instanceof HTMLElement) {
      container.style.zIndex = "0";
    }
  }, []);

  const allDeliveries = [
    ...routes.flatMap((r) => r.stops.map((s) => s.delivery)),
    ...unassigned,
  ];

  const allPoints = [
    [pantry.latitude, pantry.longitude] as [number, number],
    ...allDeliveries.map((d) => [d.latitude, d.longitude] as [number, number]),
  ];

  const center: [number, number] =
    allPoints.length > 1
      ? [
          allPoints.reduce((sum, p) => sum + p[0], 0) / allPoints.length,
          allPoints.reduce((sum, p) => sum + p[1], 0) / allPoints.length,
        ]
      : [pantry.latitude, pantry.longitude];

  const assigning = assignRoute !== null;
  const dragEnabled = settings.dragDeliveriesOnMap && !assigning && !lassoMode;
  const addEnabled = settings.clickMapToAddDelivery && !assigning && !lassoMode;

  return (
    <div className="relative h-full w-full">
      <div className="pointer-events-none absolute left-3 top-3 z-[1000] flex max-w-[70%] flex-col gap-1">
        {assignRoute && (
          <div className="pointer-events-auto flex items-center gap-2 rounded bg-zinc-900 px-3 py-2 text-xs text-white shadow">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: assignRoute.color }}
            />
            <span>
              Click pins to add them to <strong>{assignRoute.name}</strong>.
              Click one of its own pins to remove it.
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
            Drag markers to move deliveries
          </div>
        )}
        {addEnabled && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Click map to add a delivery
          </div>
        )}
        {lassoMode && (
          <div className="rounded bg-white/90 px-2 py-1 text-xs text-zinc-600 shadow">
            Drag a box around deliveries to select them
          </div>
        )}
      </div>

      <div className="absolute right-3 top-3 z-[1000]">
        <button
          type="button"
          onClick={() => setLassoMode((v) => !v)}
          title="Or hold Shift and drag"
          className={`rounded px-3 py-1.5 text-xs font-medium shadow ${
            lassoMode
              ? "bg-zinc-900 text-white"
              : "bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          {lassoMode ? "Done selecting" : "Select area"}
        </button>
      </div>

      <MapContainer
        center={center}
        zoom={14}
        boxZoom={false}
        className={`h-full w-full rounded-lg ${addEnabled ? "[&_.leaflet-container]:cursor-crosshair" : ""}`}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler enabled={addEnabled} onAdd={onDeliveryAdd} />
        <MapLassoSelect
          active={lassoMode}
          points={allDeliveries}
          onSelect={onLassoSelect}
        />

        {settings.showBikeRadius && (
          <Circle
            center={[pantry.latitude, pantry.longitude]}
            radius={milesToMeters(settings.bikeRadiusMiles)}
            pathOptions={{
              color: BIKE_RADIUS_COLOR,
              fillColor: BIKE_RADIUS_COLOR,
              fillOpacity: 0.06,
              weight: 2,
              dashArray: "8 6",
            }}
          />
        )}

        <Marker
          position={[pantry.latitude, pantry.longitude]}
          icon={pantryIcon}
        >
          <Popup>
            <strong>{pantry.name}</strong>
            <br />
            {pantry.address}
          </Popup>
        </Marker>

        {routes.map((route) => {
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
              <Polyline
                positions={positions}
                pathOptions={{
                  color: route.color,
                  weight: focusId === route.id ? 4 : 3,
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
                  popupTitle={`${route.name} — Stop ${stop.order}`}
                  onMove={onDeliveryMove}
                  onClick={
                    assigning
                      ? () => onAssignClick(stop.delivery.id)
                      : undefined
                  }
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
            size={assigning ? 20 : 18}
            opacity={0.9}
            draggable={dragEnabled}
            highlighted={selectedIds.has(delivery.id)}
            popupTitle="Unassigned"
            onMove={onDeliveryMove}
            onClick={assigning ? () => onAssignClick(delivery.id) : undefined}
          />
        ))}
      </MapContainer>
    </div>
  );
}
