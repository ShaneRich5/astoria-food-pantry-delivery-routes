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
import { UNASSIGNED_COLOR } from "@/lib/colors";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";
import type { PinStack } from "@/lib/selection";
import type { Delivery, Route } from "@/lib/types";

interface StackMarkerProps {
  stack: PinStack;
  routes: Route[];
  size: number;
  opacity: number;
  draggable: boolean;
  highlighted: boolean;
  /** When set, a tap calls this instead of opening the list. */
  onClick?: () => void;
  /** Moves every delivery here to where the pin was dropped. */
  onMove: (deliveries: Delivery[]) => void;
  onEdit: (deliveryId: string) => void;
  onMoveTo: (deliveryId: string, target: BulkTarget) => void;
}

/** Each member's color around the ring, so a split pair shows both. */
function ringGradient(stack: PinStack): string {
  const colors = stack.members.map((m) => m.route?.color ?? UNASSIGNED_COLOR);
  const step = 100 / colors.length;
  return `conic-gradient(${colors
    .map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`)
    .join(", ")})`;
}

function createStackIcon(
  stack: PinStack,
  size: number,
  opacity: number,
  draggable: boolean,
  highlighted: boolean,
): DeliveryPinIcon {
  const inner = Math.round(size * 0.58);
  return new DeliveryPinIcon(
    size,
    `<div data-stack-count="${stack.members.length}" style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${ringGradient(stack)};
      opacity: ${highlighted ? 1 : opacity};
      border: ${highlighted ? "3px solid #111827" : "2px solid white"};
      box-shadow: ${highlighted ? "0 0 0 3px #fde047" : "0 1px 3px rgba(0,0,0,0.35)"};
      cursor: ${draggable ? "grab" : "pointer"};
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    "><span style="
      width: ${inner}px;
      height: ${inner}px;
      border-radius: 50%;
      background: white;
      color: #111827;
      display: flex;
      align-items: center;
      justify-content: center;
      font: 700 ${Math.max(9, Math.round(size * 0.42))}px system-ui, sans-serif;
    ">${stack.members.length}</span></div>`,
    `${stack.members.length} deliveries at ${stack.members[0].delivery.address || "this location"}`,
    highlighted,
  );
}

function placeLabel(member: PinStack["members"][number]): string {
  return member.route
    ? `${member.route.name}, stop ${member.order}`
    : "Not in a group";
}

/**
 * One pin for several deliveries at the same spot, marked with how many
 * there are. Tapping it lists every one, each with its own group and its
 * own Move to and Edit, so none is hidden under another.
 */
export function StackMarker({
  stack,
  routes,
  size,
  opacity,
  draggable,
  highlighted,
  onClick,
  onMove,
  onEdit,
  onMoveTo,
}: StackMarkerProps) {
  const icon = useMemo(
    () => createStackIcon(stack, size, opacity, draggable, highlighted),
    [stack, size, opacity, draggable, highlighted],
  );

  function handleDragEnd(event: LeafletEvent) {
    const marker = event.target;
    if (!("getLatLng" in marker) || typeof marker.getLatLng !== "function") {
      return;
    }
    const { lat, lng } = marker.getLatLng();
    onMove(
      stack.members.map((m) => ({
        ...m.delivery,
        latitude: lat,
        longitude: lng,
      })),
    );
  }

  const address = stack.members[0].delivery.address || "This spot";

  return (
    <Marker
      position={[stack.latitude, stack.longitude]}
      icon={icon}
      draggable={draggable}
      eventHandlers={{
        ...(draggable ? { dragend: handleDragEnd } : {}),
        ...(onClick ? { click: onClick } : {}),
      }}
    >
      <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
        <div className="text-sm leading-snug">
          <strong>
            {stack.members.length} deliveries at {address}
          </strong>
          {stack.members.map((m) => (
            <div key={m.delivery.id}>
              {m.delivery.recipientName || "Unnamed recipient"}
              {m.delivery.unit ? ` (${m.delivery.unit})` : ""} · {placeLabel(m)}
            </div>
          ))}
        </div>
      </Tooltip>
      {!onClick && (
        <Popup>
          <div className="text-sm leading-snug">
            <strong>
              {stack.members.length} deliveries at {address}
            </strong>
            <ul className="mt-1 divide-y divide-zinc-100">
              {stack.members.map((m) => (
                <li key={m.delivery.id} className="py-1.5">
                  <div className="font-medium">
                    {m.delivery.recipientName || "Unnamed recipient"}
                    {m.delivery.unit ? ` · ${m.delivery.unit}` : ""}
                  </div>
                  <div className="text-xs text-zinc-500">{placeLabel(m)}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <select
                      value={m.route?.id ?? UNASSIGNED_ROUTE_ID}
                      onChange={(e) =>
                        onMoveTo(
                          m.delivery.id,
                          routeTargetFromValue(e.target.value),
                        )
                      }
                      aria-label={`Move ${m.delivery.recipientName || "delivery"} to`}
                      className="min-w-0 flex-1 rounded border border-zinc-300 bg-white px-1 py-0.5 text-xs text-zinc-900"
                    >
                      <RouteTargetOptions routes={routes} />
                    </select>
                    <button
                      type="button"
                      onClick={() => onEdit(m.delivery.id)}
                      className="rounded border border-zinc-300 px-2 py-0.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Popup>
      )}
    </Marker>
  );
}
