"use client";

import { Fragment, useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet";
import type { Delivery, Pantry, Route } from "@/lib/types";
import { PANTRY_COLOR, UNASSIGNED_COLOR } from "@/lib/colors";
import "leaflet/dist/leaflet.css";

interface MapProps {
  pantry: Pantry;
  routes: Route[];
  unassigned: Delivery[];
  selectedRouteId: string | null;
}

function routeOpacity(routeId: string, selectedRouteId: string | null): number {
  if (!selectedRouteId || selectedRouteId === routeId) return 1;
  return 0.25;
}

export function Map({ pantry, routes, unassigned, selectedRouteId }: MapProps) {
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

  return (
    <MapContainer
      center={center}
      zoom={14}
      className="h-full w-full rounded-lg"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <CircleMarker
        center={[pantry.latitude, pantry.longitude]}
        radius={10}
        pathOptions={{ color: PANTRY_COLOR, fillColor: PANTRY_COLOR, fillOpacity: 1 }}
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
              [s.delivery.latitude, s.delivery.longitude] as [number, number],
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
              <CircleMarker
                key={stop.delivery.id}
                center={[stop.delivery.latitude, stop.delivery.longitude]}
                radius={selectedRouteId === route.id ? 9 : 7}
                pathOptions={{
                  color: route.color,
                  fillColor: route.color,
                  fillOpacity: opacity,
                }}
              >
                <Popup>
                  <strong>
                    {route.name} — Stop {stop.order}
                  </strong>
                  <br />
                  {stop.delivery.recipientName}
                  <br />
                  {stop.delivery.address}
                </Popup>
              </CircleMarker>
            ))}
          </Fragment>
        );
      })}

      {unassigned.map((delivery) => (
        <CircleMarker
          key={delivery.id}
          center={[delivery.latitude, delivery.longitude]}
          radius={7}
          pathOptions={{
            color: UNASSIGNED_COLOR,
            fillColor: UNASSIGNED_COLOR,
            fillOpacity: 0.8,
            dashArray: "4",
          }}
        >
          <Popup>
            <strong>Unassigned</strong>
            <br />
            {delivery.recipientName}
            <br />
            {delivery.address}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
