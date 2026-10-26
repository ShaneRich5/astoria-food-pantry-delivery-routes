"use client";

import { useEffect, useRef } from "react";
import { VisibilityIcon } from "@/components/visibility-icon";
import { BIKE_MAX_STOPS } from "@/lib/grouping";
import type { Route, RouteStop, RouteType } from "@/lib/types";

export interface DragPayload {
  deliveryId: string;
  fromRouteId: string;
  fromIndex: number;
}

interface RouteCardProps {
  route: Route;
  selected: boolean;
  assigning: boolean;
  /** Whether the route is drawn on the map. */
  visible: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (deliveryId: string) => void;
  onToggleAssign: () => void;
  onToggleVisible: () => void;
  onSelect: () => void;
  onRename: (name: string) => void;
  onChangeType: (type: RouteType) => void;
  onDrop: (payload: DragPayload, toIndex: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function RouteCard({
  route,
  selected,
  assigning,
  visible,
  selectedIds,
  onToggleSelect,
  onToggleAssign,
  onToggleVisible,
  onSelect,
  onRename,
  onChangeType,
  onDrop,
  onReorder,
}: RouteCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // A route picked on the map may be far down the list; bring it into view.
  useEffect(() => {
    if (selected) {
      cardRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selected]);

  function handleDragStart(e: React.DragEvent, stop: RouteStop, index: number) {
    const payload: DragPayload = {
      deliveryId: stop.delivery.id,
      fromRouteId: route.id,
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
    if (payload.fromRouteId === route.id && payload.fromIndex === toIndex) {
      return;
    }
    if (payload.fromRouteId === route.id) {
      onReorder(payload.fromIndex, toIndex);
    } else {
      onDrop(payload, toIndex);
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  return (
    <div
      ref={cardRef}
      className={`rounded-lg border bg-white transition-shadow ${
        assigning
          ? "border-zinc-900 shadow-md ring-2 ring-zinc-900"
          : selected
            ? "border-zinc-400 shadow-md ring-2 ring-zinc-300"
            : "border-zinc-200"
      }`}
      onClick={onSelect}
    >
      <div
        className="flex cursor-pointer items-center gap-2 border-b border-zinc-100 px-3 py-2 hover:bg-zinc-50"
        style={{ borderLeftWidth: 4, borderLeftColor: route.color }}
        title="Click to focus this route on the map"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleVisible();
          }}
          aria-pressed={visible}
          aria-label={`${visible ? "Hide" : "Show"} ${route.name} on the map`}
          title={visible ? "Hide on map" : "Show on map"}
          className={`shrink-0 rounded p-0.5 hover:bg-zinc-100 ${
            visible ? "text-zinc-600" : "text-zinc-300"
          }`}
        >
          <VisibilityIcon visible={visible} />
        </button>
        <span
          className="h-3 w-3 shrink-0 rounded-full"
          style={{
            backgroundColor: visible ? route.color : "transparent",
            boxShadow: `inset 0 0 0 2px ${route.color}`,
          }}
        />
        <input
          type="text"
          value={route.name}
          onChange={(e) => onRename(e.target.value)}
          className="min-w-0 flex-1 cursor-pointer bg-transparent text-sm font-semibold outline-none focus:cursor-text"
        />
        <select
          value={route.type}
          onChange={(e) => onChangeType(e.target.value as RouteType)}
          onClick={(e) => e.stopPropagation()}
          className="rounded border border-zinc-200 bg-white px-1 py-0.5 text-xs uppercase text-zinc-600"
        >
          <option value="walk">Walk</option>
          <option value="bike">Bike</option>
        </select>
        <span className="text-xs text-zinc-400">
          {route.stops.length} stop{route.stops.length === 1 ? "" : "s"}
          {route.type === "bike" && route.stops.length > BIKE_MAX_STOPS
            ? ` (max ${BIKE_MAX_STOPS})`
            : ""}
        </span>
      </div>
      <div className="flex justify-end border-b border-zinc-100 px-3 py-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleAssign();
          }}
          className={`rounded px-2 py-0.5 text-xs font-medium ${
            assigning
              ? "bg-zinc-900 text-white"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          {assigning ? "Done adding" : "+ Add from map"}
        </button>
      </div>

      <ul className="divide-y divide-zinc-50">
        {route.stops.map((stop, index) => (
          <li
            key={stop.delivery.id}
            draggable
            onDragStart={(e) => handleDragStart(e, stop, index)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
            className="flex cursor-grab items-start gap-2 px-3 py-2 text-sm active:cursor-grabbing"
          >
            <input
              type="checkbox"
              checked={selectedIds.has(stop.delivery.id)}
              onChange={() => onToggleSelect(stop.delivery.id)}
              onClick={(e) => e.stopPropagation()}
              aria-label={`Select ${stop.delivery.recipientName || "delivery"}`}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
            />
            <span className="mt-0.5 w-4 shrink-0 text-xs font-medium text-zinc-400">
              {stop.order}
            </span>
            <div className="min-w-0">
              <div className="font-medium">{stop.delivery.recipientName}</div>
              <div className="truncate text-xs text-zinc-500">
                {stop.delivery.address}
              </div>
            </div>
            {stop.delivery.pantryRoute && (
              <span
                title="Route on the pantry's current printed sheets"
                className={`ml-auto mt-0.5 shrink-0 text-xs ${
                  stop.delivery.pantryRoute === route.name
                    ? "text-zinc-400"
                    : "text-amber-600"
                }`}
              >
                Sheet: {stop.delivery.pantryRoute}
              </span>
            )}
          </li>
        ))}
        <li
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, route.stops.length)}
          className="px-3 py-2 text-xs text-zinc-400"
        >
          Drop here to add to end
        </li>
      </ul>
    </div>
  );
}
