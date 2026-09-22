"use client";

import { latLngBounds, type LatLng } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { Rectangle, useMap, useMapEvents } from "react-leaflet";

export interface LassoPoint {
  id: string;
  latitude: number;
  longitude: number;
}

interface MapLassoSelectProps {
  /** Always-on lasso mode (toolbar toggle). Shift+drag works regardless. */
  active: boolean;
  points: LassoPoint[];
  onSelect: (ids: string[]) => void;
}

export function MapLassoSelect({
  active,
  points,
  onSelect,
}: MapLassoSelectProps) {
  const map = useMap();
  const [shiftHeld, setShiftHeld] = useState(false);
  const [box, setBox] = useState<{ start: LatLng; end: LatLng } | null>(null);
  const boxRef = useRef(box);
  const pointsRef = useRef(points);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    boxRef.current = box;
    pointsRef.current = points;
    onSelectRef.current = onSelect;
  });

  const enabled = active || shiftHeld;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      setShiftHeld(e.shiftKey);
    }
    function onBlur() {
      setShiftHeld(false);
    }
    function onMouseUp() {
      const current = boxRef.current;
      if (!current) return;
      const bounds = latLngBounds(current.start, current.end);
      const ids = pointsRef.current
        .filter((p) => bounds.contains([p.latitude, p.longitude]))
        .map((p) => p.id);
      setBox(null);
      if (ids.length > 0) onSelectRef.current(ids);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("keyup", onKey);
    document.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keyup", onKey);
      document.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    if (enabled) map.dragging.disable();
    else map.dragging.enable();
    map.getContainer().style.cursor = enabled ? "crosshair" : "";
  }, [enabled, map]);

  useMapEvents({
    mousedown(e) {
      if (!enabled) return;
      setBox({ start: e.latlng, end: e.latlng });
    },
    mousemove(e) {
      if (!boxRef.current) return;
      setBox({ start: boxRef.current.start, end: e.latlng });
    },
  });

  if (!box) return null;
  return (
    <Rectangle
      bounds={latLngBounds(box.start, box.end)}
      pathOptions={{
        color: "#111827",
        weight: 1,
        dashArray: "4 4",
        fillOpacity: 0.08,
      }}
    />
  );
}
