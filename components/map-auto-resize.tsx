"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import type { Coordinates } from "@/lib/distance";

const KEEP_IN_VIEW_PADDING: [number, number] = [40, 40];

/**
 * Leaflet only re-measures the map when the window resizes. This catches
 * the map's box changing size on its own — the edit panel docking beside
 * it — which otherwise leaves gray, unclickable strips. `keepInView` (the
 * delivery being edited) is panned back into view after a resize, since
 * the map shrinks around its center and a pin just added near the edge
 * would end up off screen.
 */
export function MapAutoResize({
  keepInView,
}: {
  keepInView: Coordinates | null;
}) {
  const map = useMap();
  const latitude = keepInView?.latitude;
  const longitude = keepInView?.longitude;
  const target = useRef<[number, number] | null>(null);

  useEffect(() => {
    target.current =
      latitude === undefined || longitude === undefined
        ? null
        : [latitude, longitude];
    if (target.current) {
      map.panInside(target.current, { padding: KEEP_IN_VIEW_PADDING });
    }
  }, [map, latitude, longitude]);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      if (target.current) {
        map.panInside(target.current, { padding: KEEP_IN_VIEW_PADDING });
      }
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}
