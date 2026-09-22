"use client";

import { DivIcon, type LeafletEvent } from "leaflet";
import { useMemo } from "react";
import { Marker, Popup, Tooltip } from "react-leaflet";
import type { Delivery } from "@/lib/types";

interface DraggableDeliveryMarkerProps {
  delivery: Delivery;
  color: string;
  size: number;
  opacity: number;
  draggable: boolean;
  highlighted?: boolean;
  popupTitle: string;
  onMove: (delivery: Delivery) => void;
  /** When set, a click calls this instead of opening the popup. */
  onClick?: () => void;
}

function createCircleIcon(
  color: string,
  size: number,
  opacity: number,
  draggable: boolean,
  highlighted: boolean,
): DivIcon {
  return new DivIcon({
    className: "",
    html: `<div style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${color};
      opacity: ${highlighted ? 1 : opacity};
      border: ${highlighted ? "3px solid #111827" : "2px solid white"};
      box-shadow: ${highlighted ? "0 0 0 3px #fde047" : "0 1px 3px rgba(0,0,0,0.35)"};
      cursor: ${draggable ? "grab" : "pointer"};
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function DeliveryDetails({
  delivery,
  title,
  showDragHint,
}: {
  delivery: Delivery;
  title: string;
  showDragHint?: boolean;
}) {
  return (
    <div className="text-sm leading-snug">
      <strong>{title}</strong>
      <div>{delivery.recipientName || "Unnamed recipient"}</div>
      <div>{delivery.address || "No address"}</div>
      {delivery.phone && <div>Phone: {delivery.phone}</div>}
      {delivery.language && <div>Language: {delivery.language}</div>}
      {delivery.deliveryInstructions && (
        <div>Instructions: {delivery.deliveryInstructions}</div>
      )}
      {delivery.notes && <div>Notes: {delivery.notes}</div>}
      {showDragHint && (
        <div className="mt-1 text-xs text-zinc-500">Drag to reposition</div>
      )}
    </div>
  );
}

export function DraggableDeliveryMarker({
  delivery,
  color,
  size,
  opacity,
  draggable,
  highlighted = false,
  popupTitle,
  onMove,
  onClick,
}: DraggableDeliveryMarkerProps) {
  const icon = useMemo(
    () => createCircleIcon(color, size, opacity, draggable, highlighted),
    [color, size, opacity, draggable, highlighted],
  );

  function handleDragEnd(event: LeafletEvent) {
    const marker = event.target;
    if (!("getLatLng" in marker) || typeof marker.getLatLng !== "function") {
      return;
    }
    const { lat, lng } = marker.getLatLng();
    onMove({
      ...delivery,
      latitude: lat,
      longitude: lng,
    });
  }

  return (
    <Marker
      position={[delivery.latitude, delivery.longitude]}
      icon={icon}
      draggable={draggable}
      eventHandlers={{
        ...(draggable ? { dragend: handleDragEnd } : {}),
        ...(onClick ? { click: onClick } : {}),
      }}
    >
      <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
        <DeliveryDetails delivery={delivery} title={popupTitle} />
      </Tooltip>
      {!onClick && (
        <Popup>
          <DeliveryDetails
            delivery={delivery}
            title={popupTitle}
            showDragHint={draggable}
          />
        </Popup>
      )}
    </Marker>
  );
}
