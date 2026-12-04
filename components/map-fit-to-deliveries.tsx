"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import type { LatLngTuple } from "@/lib/selection";

const FIT_PADDING: [number, number] = [40, 40];
// Keeps a plan of one or two nearby stops from zooming in to rooftops.
const FIT_MAX_ZOOM = 16;

/**
 * Opens the map fitted to the pantry and every delivery, so stops a block
 * apart don't draw on top of each other. It fits once when the deliveries
 * first arrive, and again when `fitKey` changes (a different data set, such
 * as a CSV import). Edits after that never move the map, so it doesn't
 * fight the organizer's own panning and zooming.
 */
export function MapFitToDeliveries({
  points,
  fitKey,
}: {
  points: LatLngTuple[];
  fitKey: string;
}) {
  const map = useMap();
  const latest = useRef(points);
  const fittedKey = useRef<string | null>(null);
  const hasDeliveries = points.length > 1;

  useEffect(() => {
    latest.current = points;
  });

  useEffect(() => {
    if (!hasDeliveries || fittedKey.current === fitKey) return;
    fittedKey.current = fitKey;
    map.invalidateSize();
    map.fitBounds(latest.current, {
      padding: FIT_PADDING,
      maxZoom: FIT_MAX_ZOOM,
      animate: false,
    });
  }, [map, fitKey, hasDeliveries]);

  return null;
}
