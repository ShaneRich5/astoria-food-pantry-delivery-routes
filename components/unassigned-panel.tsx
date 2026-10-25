"use client";

import type { Delivery } from "@/lib/types";
import type { DragPayload } from "./route-card";
import { UNASSIGNED_ROUTE_ID } from "@/lib/routeEdits";

interface UnassignedPanelProps {
  deliveries: Delivery[];
  selectedIds: Set<string>;
  onToggleSelect: (deliveryId: string) => void;
  onDrop: (payload: DragPayload, toIndex: number) => void;
}

export function UnassignedPanel({
  deliveries,
  selectedIds,
  onToggleSelect,
  onDrop,
}: UnassignedPanelProps) {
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
  }

  function handleDrop(e: React.DragEvent, toIndex: number) {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    if (
      payload.fromRouteId === UNASSIGNED_ROUTE_ID &&
      payload.fromIndex === toIndex
    ) {
      return;
    }
    onDrop(payload, toIndex);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  return (
    <section className="rounded-lg border border-amber-200 bg-amber-50">
      <div className="border-b border-amber-200 px-3 py-2">
        <h3 className="text-xs font-semibold uppercase text-amber-800">
          Unassigned ({deliveries.length})
        </h3>
        <p className="mt-0.5 text-xs text-amber-700">
          Tick deliveries to move them together, or drag them into a route.
        </p>
      </div>

      {deliveries.length === 0 ? (
        <div
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, 0)}
          className="px-3 py-4 text-center text-xs text-amber-700"
        >
          Drop deliveries here to unassign
        </div>
      ) : (
        <ul className="divide-y divide-amber-100">
          {deliveries.map((delivery, index) => (
            <li
              key={delivery.id}
              draggable
              onDragStart={(e) => handleDragStart(e, delivery, index)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, index)}
              className="flex cursor-grab items-start gap-2 px-3 py-2 text-sm active:cursor-grabbing"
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
                <div className="truncate text-xs text-amber-800">
                  {delivery.address || "No address"}
                </div>
                {delivery.pantryRoute && (
                  <div className="text-xs text-amber-700">
                    Sheet: {delivery.pantryRoute}
                  </div>
                )}
              </div>
            </li>
          ))}
          <li
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, deliveries.length)}
            className="px-3 py-2 text-xs text-amber-700"
          >
            Drop here to unassign
          </li>
        </ul>
      )}
    </section>
  );
}
