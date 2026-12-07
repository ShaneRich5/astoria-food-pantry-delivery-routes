"use client";

import { useState } from "react";
import { dropLineClass, useListDrop } from "@/components/use-list-drop";
import type { Delivery } from "@/lib/types";
import type { DragPayload } from "./route-card";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";

interface UnassignedPanelProps {
  deliveries: Delivery[];
  selectedIds: Set<string>;
  /** A pin just clicked on the map, highlighted here. */
  focusedDeliveryId?: string | null;
  onToggleSelect: (deliveryId: string) => void;
  onDrop: (payload: DragPayload, toIndex: number) => void;
}

export function UnassignedPanel({
  deliveries,
  selectedIds,
  focusedDeliveryId,
  onToggleSelect,
  onDrop,
}: UnassignedPanelProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function handleDragStart(
    e: React.DragEvent,
    delivery: Delivery,
    index: number,
  ) {
    const payload: DragPayload = {
      deliveryId: delivery.id,
      fromRouteId: UNASSIGNED_ROUTE_ID,
      fromIndex: index,
    };
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(delivery.id);
  }

  function handleDropAt(e: React.DragEvent, toIndex: number) {
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    // Reordering within the unassigned list isn't meaningful.
    if (payload.fromRouteId === UNASSIGNED_ROUTE_ID) return;
    onDrop(payload, toIndex);
  }

  const { dropIndex, rowProps, listProps, clearDrop } = useListDrop(
    deliveries.length,
    handleDropAt,
  );

  return (
    <section
      {...listProps}
      className="rounded-lg border border-zinc-200 bg-white"
    >
      <div className="border-b border-zinc-200 px-3 py-2">
        <h2 className="text-sm font-semibold text-zinc-800">
          Not in a group ({deliveries.length})
        </h2>
        <p className="mt-0.5 text-xs text-zinc-600">
          Tick deliveries to move them together, or drag one onto a group.
        </p>
      </div>

      {deliveries.length === 0 ? (
        <div className="px-3 py-4 text-center text-xs text-zinc-600">
          Everyone is in a group. Drag a delivery here to take it out.
        </div>
      ) : (
        <ul className="max-h-64 overflow-y-auto divide-y divide-zinc-100">
          {deliveries.map((delivery, index) => (
            <li
              key={delivery.id}
              data-delivery-id={delivery.id}
              draggable
              onDragStart={(e) => handleDragStart(e, delivery, index)}
              onDragEnd={() => {
                setDraggingId(null);
                clearDrop();
              }}
              {...rowProps(index)}
              className={`flex cursor-grab items-start gap-2 px-3 py-2 text-sm transition-colors active:cursor-grabbing ${
                draggingId === delivery.id ? "opacity-40" : ""
              } ${
                focusedDeliveryId === delivery.id ? "bg-yellow-100" : ""
              } ${dropLineClass(dropIndex, index, deliveries.length)}`}
            >
              <input
                type="checkbox"
                checked={selectedIds.has(delivery.id)}
                onChange={() => onToggleSelect(delivery.id)}
                aria-label={`Select ${delivery.recipientName || "delivery"}`}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
              />
              <div className="min-w-0">
                <div className="font-medium">
                  {delivery.recipientName || "Unnamed recipient"}
                </div>
                <div className="truncate text-xs text-zinc-600">
                  {delivery.address || "No address"}
                </div>
                {delivery.pantryRoute && (
                  <div className="text-xs text-zinc-600">
                    Sheet: {delivery.pantryRoute}
                  </div>
                )}
              </div>
            </li>
          ))}
          <li className="px-3 py-2 text-xs text-zinc-600">
            Drag a delivery here to take it out of its group
          </li>
        </ul>
      )}
    </section>
  );
}
