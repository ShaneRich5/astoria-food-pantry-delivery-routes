"use client";

import type { Route, RouteStop } from "@/lib/types";

export interface DragPayload {
  deliveryId: string;
  fromRouteId: string;
  fromIndex: number;
}

interface RouteCardProps {
  route: Route;
  selected: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  onDrop: (payload: DragPayload, toIndex: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function RouteCard({
  route,
  selected,
  onSelect,
  onRename,
  onDrop,
  onReorder,
}: RouteCardProps) {
  function handleDragStart(
    e: React.DragEvent,
    stop: RouteStop,
    index: number,
  ) {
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
      className={`rounded-lg border bg-white transition-shadow ${
        selected
          ? "border-zinc-400 shadow-md ring-2 ring-zinc-300"
          : "border-zinc-200"
      }`}
      onClick={onSelect}
    >
      <div
        className="flex items-center gap-2 border-b border-zinc-100 px-3 py-2"
        style={{ borderLeftWidth: 4, borderLeftColor: route.color }}
      >
        <span
          className="h-3 w-3 shrink-0 rounded-full"
          style={{ backgroundColor: route.color }}
        />
        <input
          type="text"
          value={route.name}
          onChange={(e) => onRename(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
        />
        <span className="text-xs uppercase text-zinc-400">{route.type}</span>
        <span className="text-xs text-zinc-400">{route.stops.length} stops</span>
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
            <span className="mt-0.5 w-4 shrink-0 text-xs font-medium text-zinc-400">
              {stop.order}
            </span>
            <div className="min-w-0">
              <div className="font-medium">{stop.delivery.recipientName}</div>
              <div className="truncate text-xs text-zinc-500">
                {stop.delivery.address}
              </div>
            </div>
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
