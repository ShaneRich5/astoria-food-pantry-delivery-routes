"use client";

import type { LeafletEvent } from "leaflet";
import { DeliveryPinIcon } from "./delivery-pin-icon";
import { useMemo } from "react";
import { Marker, Popup, Tooltip } from "react-leaflet";
import {
  RouteTargetOptions,
  routeTargetFromValue,
  type BulkTarget,
} from "@/components/bulk-assign-bar";
import type { Delivery, Route } from "@/lib/types";

interface DraggableDeliveryMarkerProps {
  delivery: Delivery;
  color: string;
  size: number;
  opacity: number;
  draggable: boolean;
  highlighted?: boolean;
  /** Drawn as a white ring in `color` rather than filled: a delivery that
   * isn't in a group yet. */
  hollow?: boolean;
  /** Stop order shown inside the pin, e.g. "3" — omit for unassigned. */
  label?: number;
  popupTitle: string;
  onMove: (delivery: Delivery) => void;
  /** When set, a click calls this instead of opening the popup. */
  onClick?: () => void;
  /** Called on a click that opens the popup, e.g. to show it in the sidebar. */
  onSelect?: () => void;
  /** Shows a "Delete delivery" button in the popup. */
  onDelete?: () => void;
  /** Shows an "Edit details" button in the popup. */
  onEdit?: () => void;
  /** Shows a "Move to" picker in the popup, starting at the pin's own
   * route (or "unassigned"). */
  moveTo?: {
    routes: Route[];
    currentRouteId: string;
    onMove: (target: BulkTarget) => void;
  };
}

function createCircleIcon(
  deliveryId: string,
  color: string,
  size: number,
  opacity: number,
  draggable: boolean,
  highlighted: boolean,
  label: number | undefined,
  hollow: boolean,
  description: string,
): DeliveryPinIcon {
  const fontSize = Math.max(9, Math.round(size * 0.55));
  const ring = hollow
    ? `inset 0 0 0 ${Math.max(3, Math.round(size / 5))}px ${color}, `
    : "";
  return new DeliveryPinIcon(
    size,
    `<div data-delivery-id="${deliveryId.replace(/"/g, "")}" style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${hollow ? "white" : color};
      opacity: ${highlighted ? 1 : opacity};
      border: ${highlighted ? "3px solid #111827" : "2px solid white"};
      box-shadow: ${ring}${highlighted ? "0 0 0 3px #fde047" : "0 1px 3px rgba(0,0,0,0.35)"};
      cursor: ${draggable ? "grab" : "pointer"};
      display: flex;
      align-items: center;
      justify-content: center;
      font: 700 ${fontSize}px system-ui, sans-serif;
      color: white;
      text-shadow: 0 1px 1px rgba(0,0,0,0.45);
    ">${label ?? ""}</div>`,
    description,
    highlighted,
  );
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
  hollow = false,
  label,
  popupTitle,
  onMove,
  onClick,
  onSelect,
  onDelete,
  onEdit,
  moveTo,
}: DraggableDeliveryMarkerProps) {
  const description =
    [delivery.recipientName, delivery.address, popupTitle]
      .filter(Boolean)
      .join(", ") || "Delivery";
  const icon = useMemo(
    () =>
      createCircleIcon(
        delivery.id,
        color,
        size,
        opacity,
        draggable,
        highlighted,
        label,
        hollow,
        description,
      ),
    [
      delivery.id,
      color,
      size,
      opacity,
      draggable,
      highlighted,
      label,
      hollow,
      description,
    ],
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
        ...(onClick ? { click: onClick } : onSelect ? { click: onSelect } : {}),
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
          {moveTo && (
            <label className="mt-2 block text-xs text-zinc-600">
              Move to
              <select
                value={moveTo.currentRouteId}
                onChange={(e) =>
                  moveTo.onMove(routeTargetFromValue(e.target.value))
                }
                className="mt-0.5 block w-full rounded border border-zinc-300 bg-white px-1 py-0.5 text-xs text-zinc-900"
              >
                <RouteTargetOptions routes={moveTo.routes} />
              </select>
            </label>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="mr-2 mt-2 rounded border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Edit details
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                const name = delivery.recipientName || "this recipient";
                if (
                  window.confirm(
                    `Delete the delivery for ${name}? It's removed from its route and the delivery list.`,
                  )
                ) {
                  onDelete();
                }
              }}
              className="mt-2 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              Delete delivery
            </button>
          )}
        </Popup>
      )}
    </Marker>
  );
}
