"use client";

import { latLngBounds } from "leaflet";
import { useEffect, useRef, useState } from "react";
import {
  Polygon,
  Polyline,
  Rectangle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { idsInPolygon, type LatLngTuple } from "@/lib/selection";

/** The ways to pick deliveries on the map. */
export type SelectionTool = "tap" | "lasso" | "box" | "shape";

export interface SelectablePoint {
  id: string;
  latitude: number;
  longitude: number;
}

interface MapSelectionToolsProps {
  tool: SelectionTool | null;
  points: SelectablePoint[];
  onSelect: (ids: string[]) => void;
  /** Corners of the shape being drawn with the "shape" tool. */
  shapeCorners: LatLngTuple[];
  onShapeCornersChange: (corners: LatLngTuple[]) => void;
  /** Called to finish the shape (double-click, or a tap on its first
   * corner). */
  onFinishShape: () => void;
}

const SHAPE_STYLE = {
  color: "#111827",
  weight: 2,
  dashArray: "6 4",
  fillColor: "#fde047",
  fillOpacity: 0.15,
};

/**
 * Freehand (lasso), box and click-the-corners selection. Lasso and box
 * follow pointer events, so they work the same with a mouse, a finger or a
 * pen; the map stops panning while one of them is on. Holding Shift and
 * dragging draws a box whatever tool is on, as before.
 */
export function MapSelectionTools({
  tool,
  points,
  onSelect,
  shapeCorners,
  onShapeCornersChange,
  onFinishShape,
}: MapSelectionToolsProps) {
  const map = useMap();
  const [shiftHeld, setShiftHeld] = useState(false);
  const [trail, setTrail] = useState<LatLngTuple[]>([]);
  const [trailMode, setTrailMode] = useState<"lasso" | "box">("lasso");
  const drawing = useRef<{ mode: "lasso" | "box"; pointerId: number } | null>(
    null,
  );
  // The trail as drawn so far, kept outside React state too: pointer
  // events can arrive faster than renders.
  const trailRef = useRef<LatLngTuple[]>([]);
  const latest = useRef({ points, onSelect });
  useEffect(() => {
    latest.current = { points, onSelect };
  });

  const dragMode: "lasso" | "box" | null =
    tool === "lasso" ? "lasso" : tool === "box" || shiftHeld ? "box" : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      setShiftHeld(e.shiftKey);
    }
    function onBlur() {
      setShiftHeld(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // While drawing tools are on, a drag draws rather than pans, and a
  // double-click finishes a shape rather than zooming in.
  useEffect(() => {
    const container = map.getContainer();
    const drawingTool = dragMode !== null || tool === "shape";
    if (drawingTool) {
      map.dragging.disable();
      map.doubleClickZoom.disable();
      map.touchZoom.disable();
      container.style.cursor = "crosshair";
      container.style.touchAction = "none";
    }
    return () => {
      map.dragging.enable();
      map.doubleClickZoom.enable();
      map.touchZoom.enable();
      container.style.cursor = "";
      container.style.touchAction = "";
    };
  }, [dragMode, tool, map]);

  useEffect(() => {
    if (!dragMode) return;
    const container = map.getContainer();
    const at = (e: PointerEvent): LatLngTuple => {
      const latlng = map.mouseEventToLatLng(e);
      return [latlng.lat, latlng.lng];
    };

    function onDown(e: PointerEvent) {
      if (!dragMode || e.button > 0 || drawing.current) return;
      // Leave the map's own buttons (zoom, attribution) alone.
      if ((e.target as HTMLElement).closest(".leaflet-control")) return;
      drawing.current = { mode: dragMode, pointerId: e.pointerId };
      // Keeps the drag ours even when it passes over a pin. (Throws for
      // a pointer the browser doesn't know, which is harmless here.)
      try {
        container.setPointerCapture(e.pointerId);
      } catch {}
      setTrailMode(dragMode);
      trailRef.current = [at(e)];
      setTrail(trailRef.current);
      e.preventDefault();
    }
    function onMove(e: PointerEvent) {
      const current = drawing.current;
      if (!current || current.pointerId !== e.pointerId) return;
      const point = at(e);
      const t = trailRef.current;
      trailRef.current =
        current.mode === "box" ? [t[0] ?? point, point] : [...t, point];
      setTrail(trailRef.current);
    }
    function onUp(e: PointerEvent) {
      const current = drawing.current;
      if (!current || current.pointerId !== e.pointerId) return;
      drawing.current = null;
      try {
        container.releasePointerCapture(e.pointerId);
      } catch {}
      const finished = [...trailRef.current, at(e)];
      trailRef.current = [];
      setTrail([]);
      let polygon: LatLngTuple[] = finished;
      if (current.mode === "box") {
        const [[lat1, lng1], [lat2, lng2]] = [
          finished[0],
          finished[finished.length - 1],
        ];
        polygon = [
          [lat1, lng1],
          [lat1, lng2],
          [lat2, lng2],
          [lat2, lng1],
        ];
      }
      const ids = idsInPolygon(latest.current.points, polygon);
      if (ids.length > 0) latest.current.onSelect(ids);
    }
    function onCancel(e: PointerEvent) {
      if (drawing.current?.pointerId !== e.pointerId) return;
      drawing.current = null;
      trailRef.current = [];
      setTrail([]);
    }

    container.addEventListener("pointerdown", onDown);
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerup", onUp);
    container.addEventListener("pointercancel", onCancel);
    return () => {
      container.removeEventListener("pointerdown", onDown);
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerup", onUp);
      container.removeEventListener("pointercancel", onCancel);
      drawing.current = null;
    };
  }, [dragMode, map]);

  useMapEvents({
    click(e) {
      if (tool !== "shape" || dragMode) return;
      const corner: LatLngTuple = [e.latlng.lat, e.latlng.lng];
      // Tapping near the first corner closes the shape.
      if (shapeCorners.length >= 3) {
        const first = map.latLngToContainerPoint(shapeCorners[0]);
        if (first.distanceTo(e.containerPoint) < 14) {
          onFinishShape();
          return;
        }
      }
      onShapeCornersChange([...shapeCorners, corner]);
    },
    dblclick() {
      if (tool === "shape" && shapeCorners.length >= 3) onFinishShape();
    },
  });

  return (
    <>
      {trail.length > 1 &&
        (trailMode === "box" ? (
          <Rectangle
            bounds={latLngBounds(trail[0], trail[trail.length - 1])}
            interactive={false}
            pathOptions={SHAPE_STYLE}
          />
        ) : (
          <Polygon
            positions={trail}
            interactive={false}
            pathOptions={SHAPE_STYLE}
          />
        ))}
      {tool === "shape" && shapeCorners.length > 0 && (
        <>
          <Polygon
            positions={shapeCorners}
            interactive={false}
            pathOptions={{ ...SHAPE_STYLE, weight: 0 }}
          />
          <Polyline
            positions={shapeCorners}
            interactive={false}
            pathOptions={SHAPE_STYLE}
          />
        </>
      )}
    </>
  );
}
