"use client";

import { useMapEvents } from "react-leaflet";

interface MapClickHandlerProps {
  enabled: boolean;
  onAdd: (latitude: number, longitude: number) => void;
}

export function MapClickHandler({ enabled, onAdd }: MapClickHandlerProps) {
  useMapEvents({
    click(event) {
      if (!enabled || event.originalEvent.shiftKey) return;
      onAdd(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}
