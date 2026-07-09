"use client";

import { Fragment, useEffect } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet";
import { DraggableDeliveryMarker } from "@/components/DraggableDeliveryMarker";
import { MapClickHandler } from "@/components/MapClickHandler";
import { milesToMeters } from "@/lib/distance";
import type { Delivery, Pantry, Route, Settings } from "@/lib/types";
import { PANTRY_COLOR, UNASSIGNED_COLOR } from "@/lib/colors";
import "leaflet/dist/leaflet.css";

interface MapProps {
  pantry: Pantry;
  routes: Route[];
  unassigned: Delivery[];
  selectedRouteId: string | null;
  settings: Settings;
  onDeliveryMove: (delivery: Delivery) => void;
  onDeliveryAdd: (latitude: number, longitude: number) => void;
}

function routeOpacity(routeId: string, selectedRouteId: string | null): number {
  if (!selectedRouteId || selectedRouteId === routeId) return 1;
  return 0.25;
}

const BIKE_RADIUS_COLOR = "#ea580c";

export function Map({
  pantry,
  routes,
  unassigned,
  selectedRouteId,
  settings,
  onDeliveryMove,
  onDeliveryAdd,
}: MapProps) {
  useEffect(() => {
    const container = document.querySelector(".leaflet-container");
    if (container instanceof HTMLElement) {
      container.style.zIndex = "0";
    }
  }, []);

  const allPoints = [
    [pantry.latitude, pantry.longitude] as [number, number],
    ...routes.flatMap((r) =>
      r.stops.map(
        (s) => [s.delivery.latitude, s.delivery.longitude] as [number, number],
      ),
    ),
    ...unassigned.map(
      (d) => [d.latitude, d.longitude] as [number, number],
    ),
  ];

  const center: [number, number] =
    allPoints.length > 1
      ? [
          allPoints.reduce((sum, p) => sum + p[0], 0) / allPoints.length,
          allPoints.reduce((sum, p) => sum + p[1], 0) / allPoints.length,
        ]
      : [pantry.latitude, pantry.longitude];

  const dragEnabled = settings.dragDeliveriesOnMap;
  const addEnabled = settings.clickMapToAddDelivery;

  return (
    <div className="relative h-full w-full">
      {(dragEnabled || addEnabled) && (
        <div className="pointer-events-none absolute left-3 top-3 z-[1000] flex flex-col gap-1">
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
        </div>
      )}
      <MapContainer
        center={center}
        zoom={14}
        className={`h-full w-full rounded-lg ${addEnabled ? "[&_.leaflet-container]:cursor-crosshair" : ""}`}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler enabled={addEnabled} onAdd={onDeliveryAdd} />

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

        <CircleMarker
          center={[pantry.latitude, pantry.longitude]}
          radius={10}
          pathOptions={{
            color: PANTRY_COLOR,
            fillColor: PANTRY_COLOR,
            fillOpacity: 1,
          }}
        >
          <Popup>
            <strong>{pantry.name}</strong>
            <br />
            {pantry.address}
          </Popup>
        </CircleMarker>

        {routes.map((route) => {
          const opacity = routeOpacity(route.id, selectedRouteId);
          const positions: [number, number][] = [
            [pantry.latitude, pantry.longitude],
            ...route.stops.map(
              (s) =>
                [s.delivery.latitude, s.delivery.longitude] as [
                  number,
                  number,
                ],
            ),
          ];

          return (
            <Fragment key={route.id}>
              <Polyline
                positions={positions}
                pathOptions={{
                  color: route.color,
                  weight: selectedRouteId === route.id ? 4 : 3,
                  opacity,
                }}
              />
              {route.stops.map((stop) => (
                <DraggableDeliveryMarker
                  key={stop.delivery.id}
                  delivery={stop.delivery}
                  color={route.color}
                  size={selectedRouteId === route.id ? 18 : 14}
                  opacity={opacity}
                  draggable={dragEnabled}
                  popupTitle={`${route.name} — Stop ${stop.order}`}
                  onMove={onDeliveryMove}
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
            size={14}
            opacity={0.9}
            draggable={dragEnabled}
            popupTitle="Unassigned"
            onMove={onDeliveryMove}
          />
        ))}
      </MapContainer>
    </div>
  );
}
