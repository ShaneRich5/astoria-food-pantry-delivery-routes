"use client";

import { Icon } from "./pantry-icons";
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
  /** Deletes every delivery not in a group. Shown only with Show bulk
   * delete on. */
  onDeleteAll?: () => void;
}

export function UnassignedPanel({
  deliveries,
  selectedIds,
  focusedDeliveryId,
  onToggleSelect,
  onDrop,
  onDeleteAll,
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
    <section {...listProps} className="unassigned-list">
      <div className="border-b border-zinc-200 pb-3">
        <h2 className="flex items-center gap-2 font-semibold tracking-tight text-zinc-900">
          Not in a group{" "}
          <span className="rounded-full bg-[#fff0df] px-2 py-0.5 text-[13px] text-[#a23d04]">
            {deliveries.length}
          </span>
          {onDeleteAll && deliveries.length > 0 && (
            <button
              type="button"
              onClick={onDeleteAll}
              className="ml-auto flex min-h-8 items-center gap-1 text-[13px] font-medium text-red-700 hover:text-red-900"
            >
              <Icon name="trash" size={15} />
              Delete all
            </button>
          )}
        </h2>
        <p className="mt-0.5 text-xs text-zinc-600">
          Check stops to pick them or drag them into a group.
        </p>
      </div>

      {deliveries.length === 0 ? (
        <div className="px-3 py-4 text-center text-xs text-zinc-600">
          Everyone is in a group. Drag a delivery here to take it out.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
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
              className={`flex cursor-grab items-center gap-3 px-1 py-2.5 hover:bg-zinc-50 has-checked:bg-teal-50 text-sm transition-colors active:cursor-grabbing ${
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
                className="size-[18px] shrink-0 cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-zinc-900">
                  {delivery.recipientName || "Unnamed recipient"}
                </div>
                <div className="mt-0.5 truncate text-[13px] text-zinc-600">
                  {delivery.address || "No address"}
                </div>
                {delivery.pantryRoute && (
                  <div className="text-xs text-zinc-600">
                    Sheet: {delivery.pantryRoute}
                  </div>
                )}
              </div>
              <span className="text-zinc-500">
                <Icon name="grip" size={18} />
              </span>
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
