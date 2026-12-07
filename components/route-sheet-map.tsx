"use client";

import { DivIcon, latLngBounds, type LatLngBounds } from "leaflet";
import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
} from "react-leaflet";
import { isGeometryStale, stopSignature } from "@/lib/routing/geometryCache";
import { returnsToPantry, type Pantry, type Route } from "@/lib/types";
import "leaflet/dist/leaflet.css";

interface RouteSheetMapProps {
  route: Route;
  pantry: Pantry;
  onReady: (id: string) => void;
}

function numberedIcon(label: string, pantry = false) {
  const size = pantry ? 26 : 20;
  return new DivIcon({
    className: "route-sheet-pin",
    html: `<span style="display:block;min-width:${size}px;width:max-content;padding:0 3px;border:2px solid white;outline:1px solid #111;background:${pantry ? "#172c2a" : "#fff"};color:${pantry ? "#fff" : "#111"};border-radius:${pantry ? "4px" : "14px"};font:700 ${pantry ? 12 : 11}px/${size - 4}px Arial;text-align:center">${label}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function PrintMapFit({ bounds }: { bounds: LatLngBounds }) {
  const map = useMap();
  useEffect(() => {
    const fit = () => {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16, animate: false });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    window.addEventListener("beforeprint", fit);
    window.addEventListener("afterprint", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", fit);
      window.removeEventListener("afterprint", fit);
    };
  }, [map, bounds]);
  return null;
}

/** Read-only browser map: no extra routing requests or static-map API key. */
export function RouteSheetMap({ route, pantry, onReady }: RouteSheetMapProps) {
  const [tileError, setTileError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const mapId = `${route.id}:${stopSignature(route)}`;
  const streetPath = !isGeometryStale(route) && !!route.geometry?.path.length;
  const points: [number, number][] = [
    [pantry.latitude, pantry.longitude],
    ...route.stops.map(
      ({ delivery }) =>
        [delivery.latitude, delivery.longitude] as [number, number],
    ),
  ];
  const path = streetPath
    ? route.geometry!.path
    : [...points, ...(returnsToPantry(route) ? [points[0]] : [])];
  const bounds = latLngBounds([...points, ...path]);
  // Shared addresses get one badge containing every matching table number.
  const pins = new Map<
    string,
    { position: [number, number]; numbers: number[] }
  >();
  route.stops.forEach(({ delivery }, index) => {
    const key = `${delivery.latitude},${delivery.longitude}`;
    const existing = pins.get(key);
    if (existing) existing.numbers.push(index + 1);
    else
      pins.set(key, {
        position: [delivery.latitude, delivery.longitude],
        numbers: [index + 1],
      });
  });
  const tileEvents = useMemo(
    () => ({
      load: () => {
        setLoaded(true);
        onReady(mapId);
      },
      tileerror: () => setTileError(true),
    }),
    [mapId, onReady],
  );

  useEffect(() => {
    // A tile outage must not prevent volunteers from printing the stop list.
    const timer = window.setTimeout(() => {
      setTileError(true);
      onReady(mapId);
    }, 15000);
    if (loaded) window.clearTimeout(timer);
    return () => window.clearTimeout(timer);
  }, [loaded, mapId, onReady]);

  return (
    <figure
      className="route-sheet-map mb-3"
      aria-label={`Route map for ${route.name}`}
      data-path-kind={streetPath ? "street" : "straight-line"}
    >
      <div
        className="relative h-[220px] overflow-hidden border border-zinc-400"
        data-map-ready={loaded || tileError}
      >
        <MapContainer
          bounds={bounds}
          boundsOptions={{ padding: [32, 32], maxZoom: 16 }}
          className="h-full w-full"
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          zoomAnimation={false}
          fadeAnimation={false}
          markerZoomAnimation={false}
        >
          <PrintMapFit bounds={bounds} />
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={19}
            keepBuffer={0}
            updateWhenIdle
            referrerPolicy="strict-origin-when-cross-origin"
            eventHandlers={tileEvents}
          />
          <Polyline
            positions={path}
            pathOptions={{ color: "#fff", weight: 7, opacity: 1 }}
            interactive={false}
          />
          <Polyline
            positions={path}
            pathOptions={{
              color: route.color,
              weight: 4,
              opacity: 1,
              dashArray: streetPath ? undefined : "6 5",
            }}
            interactive={false}
          />
          {[...pins.entries()].map(([key, pin]) => (
            <Marker
              key={key}
              position={pin.position}
              icon={numberedIcon(pin.numbers.join(", "))}
              interactive={false}
            />
          ))}
          <Marker
            position={points[0]}
            icon={numberedIcon("P", true)}
            interactive={false}
            zIndexOffset={1000}
          />
        </MapContainer>
      </div>
      <figcaption className="mt-1 text-[10px] leading-snug">
        <span className="font-semibold">
          P = pantry · Numbers match the stop list.{" "}
        </span>
        {streetPath
          ? "Street route"
          : "Dashed line = straight-line guide; street directions unavailable"}
        .
        {tileError && (
          <span className="font-semibold">
            {" "}
            Base map incomplete; use the addresses below.
          </span>
        )}
        <span className="block">
          © OpenStreetMap contributors ·{" "}
          <a href="https://www.openstreetmap.org/copyright">
            openstreetmap.org/copyright
          </a>
        </span>
      </figcaption>
    </figure>
  );
}
