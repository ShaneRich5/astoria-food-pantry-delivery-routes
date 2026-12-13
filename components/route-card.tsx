"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/pantry-icons";
import { dropLineClass, useListDrop } from "@/components/use-list-drop";
import { VisibilityIcon } from "@/components/visibility-icon";
import { bagsFor, plural, routeBags } from "@/lib/planTotals";
import { formatRouteStats, routeStats } from "@/lib/routeStats";
import { ROUTE_TYPE_LABEL, routeModeLabel } from "@/lib/routeNames";
import {
  CART_SUGGESTED_FROM_BAGS,
  PANTRY,
  returnsToPantry,
  ROUTE_TYPES,
} from "@/lib/types";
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
  /** A stop just clicked on the map, highlighted here. */
  focusedDeliveryId?: string | null;
  onToggleSelect: (deliveryId: string) => void;
  onToggleAssign: () => void;
  onToggleVisible: () => void;
  onSelect: () => void;
  onRename: (name: string) => void;
  onChangeType: (type: RouteType) => void;
  /** Walking groups only: they take a cart, and bring it back. */
  onSetCart: (cart: boolean) => void;
  onDrop: (payload: DragPayload, toIndex: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  /** Re-sequences every stop into a short trip from the pantry. */
  onAutoOrder: () => void;
  onToggleLock: () => void;
  /** Deletes the group; its deliveries go back to not being in one. */
  onDelete: () => void;
  /** Set while groups are being checked for bulk delete. */
  checkbox?: { checked: boolean; onChange: () => void };
  /** Set when the group's street directions didn't load. */
  directionsTrouble?: { reason: string; detail?: string };
  onRetryDirections: () => void;
}

export function RouteCard({
  route,
  selected,
  assigning,
  visible,
  selectedIds,
  focusedDeliveryId,
  onToggleSelect,
  onToggleAssign,
  onToggleVisible,
  onSelect,
  onRename,
  onChangeType,
  onSetCart,
  onDrop,
  onReorder,
  onAutoOrder,
  onToggleLock,
  onDelete,
  checkbox,
  directionsTrouble,
  onRetryDirections,
}: RouteCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // A route picked on the map may be far down the list; bring it into view.
  useEffect(() => {
    const card = cardRef.current;
    if (!selected || !card) return;
    if (window.matchMedia("(max-width: 679px)").matches) {
      if (!assigning) card.scrollIntoView({ block: "nearest" });
      return;
    }
    // Give the stops the full height of the sidebar, even for a card
    // taller than the panel. Scrolling the document would move the map.
    const panel = card.closest<HTMLElement>(".plan-groups");
    if (panel)
      panel.scrollTop +=
        card.getBoundingClientRect().top -
        panel.getBoundingClientRect().top -
        6;
  }, [selected, assigning]);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const stats = routeStats(route, PANTRY);

  function handleDragStart(e: React.DragEvent, stop: RouteStop, index: number) {
    const payload: DragPayload = {
      deliveryId: stop.delivery.id,
      fromRouteId: route.id,
      fromIndex: index,
    };
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(stop.delivery.id);
  }

  // `toIndex` is the gap the stop is dropped into: 0 is before the first
  // stop, route.stops.length is after the last.
  function handleDropAt(e: React.DragEvent, toIndex: number) {
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    if (payload.fromRouteId === route.id) {
      // Dropping into the gap just before or after itself changes nothing.
      if (toIndex === payload.fromIndex || toIndex === payload.fromIndex + 1) {
        return;
      }
      onReorder(payload.fromIndex, toIndex);
    } else {
      onDrop(payload, toIndex);
    }
  }

  const { dropIndex, rowProps, listProps, clearDrop } = useListDrop(
    route.stops.length,
    handleDropAt,
  );

  const bags = routeBags(route);

  return (
    <div
      ref={cardRef}
      {...listProps}
      data-route-id={route.id}
      data-expanded={selected}
      className={`overflow-hidden rounded-xl border bg-white transition-shadow ${
        assigning
          ? "border-[#006d5c] shadow-md ring-2 ring-[#006d5c]"
          : selected
            ? "border-zinc-400 shadow-md ring-2 ring-zinc-300"
            : "border-zinc-200"
      }`}
    >
      <div
        onClick={onSelect}
        className="flex cursor-pointer items-center gap-2 px-3 py-2 hover:bg-zinc-50"
        style={{ borderLeftWidth: 6, borderLeftColor: route.color }}
        title={selected ? "Click to close" : "Click to open this group"}
      >
        {checkbox && (
          <input
            type="checkbox"
            checked={checkbox.checked}
            disabled={route.locked}
            onChange={checkbox.onChange}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Check ${route.name} to delete`}
            title={route.locked ? "Unlock this group to delete it" : undefined}
            className="size-[18px] shrink-0 cursor-pointer disabled:cursor-not-allowed"
          />
        )}
        <span
          className="h-4 w-4 shrink-0 rounded-full"
          style={{
            backgroundColor: visible ? route.color : "transparent",
            boxShadow: `inset 0 0 0 2px ${route.color}`,
          }}
        />
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={route.name}
            onChange={(e) => onRename(e.target.value)}
            // Once the card is open, clicking the name is for renaming,
            // not for closing the card.
            onClick={(e) => {
              if (selected) e.stopPropagation();
            }}
            aria-label="Group name"
            className="w-full min-w-0 cursor-pointer bg-transparent text-sm font-semibold outline-none focus:cursor-text"
          />
          <div className="text-xs text-zinc-500">
            {routeModeLabel(route)} · {plural(route.stops.length, "stop")} ·{" "}
            {plural(bags, "bag")}
            {route.locked && " · Locked"}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleVisible();
          }}
          aria-pressed={visible}
          aria-label={`${visible ? "Hide" : "Show"} ${route.name} on the map`}
          title={visible ? "Hide on map" : "Show on map"}
          className={`shrink-0 rounded p-1 hover:bg-zinc-100 ${
            visible ? "text-zinc-600" : "text-zinc-300"
          }`}
        >
          <VisibilityIcon visible={visible} />
        </button>
        <button
          type="button"
          aria-label={`${selected ? "Collapse" : "Expand"} ${route.name}`}
          aria-expanded={selected}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          className={`rounded p-1 hover:bg-zinc-100 ${selected ? "rotate-180" : ""}`}
        >
          <Icon name="down" size={16} />
        </button>
      </div>

      {!selected && (
        <div
          className="flex gap-1 border-t border-zinc-100 px-3 py-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onToggleAssign}
            disabled={route.locked}
            className="flex-1 rounded border border-zinc-200 px-2 py-1.5 text-xs hover:bg-zinc-50 disabled:opacity-40"
          >
            Edit pins
          </button>
          <button
            type="button"
            onClick={onSelect}
            className="rounded border border-zinc-200 px-2 py-1.5 text-xs hover:bg-zinc-50"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onToggleLock}
            aria-pressed={route.locked ?? false}
            className="rounded border border-zinc-200 px-2 py-1.5 text-xs hover:bg-zinc-50"
          >
            {route.locked ? "Locked" : "Lock"}
          </button>
        </div>
      )}
      {selected && (
        <>
          <div className="flex flex-wrap items-center gap-1 border-t border-zinc-100 px-3 py-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAssign();
              }}
              disabled={route.locked && !assigning}
              title={
                route.locked
                  ? "Locked: unlock this group to change who's in it"
                  : "Tap pins on the map to add them to this group or take them out"
              }
              className={`rounded px-3 py-1.5 text-xs font-medium disabled:opacity-40 ${
                assigning
                  ? "bg-[#006d5c] text-white"
                  : "border border-zinc-300 text-zinc-800 hover:bg-zinc-50"
              }`}
            >
              {assigning ? "Done" : "Edit pins"}
            </button>
            <select
              value={route.type}
              onChange={(e) => onChangeType(e.target.value as RouteType)}
              onClick={(e) => e.stopPropagation()}
              aria-label="How this group travels"
              className="rounded border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-700"
            >
              {ROUTE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ROUTE_TYPE_LABEL[type]}
                </option>
              ))}
            </select>
            {route.type === "walk" && (
              <label
                onClick={(e) => e.stopPropagation()}
                title="Walkers with a cart bring it back, so their route ends at the pantry"
                className="flex items-center gap-1 rounded px-2 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100"
              >
                <input
                  type="checkbox"
                  checked={route.cart ?? false}
                  onChange={(e) => onSetCart(e.target.checked)}
                  className="h-3.5 w-3.5"
                />
                Cart
              </label>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAutoOrder();
              }}
              disabled={route.stops.length < 2}
              title="Put the stops in a short order, starting from the pantry. Only the order changes: nobody joins or leaves the group."
              className="rounded px-2 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Suggest stop order
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLock();
              }}
              aria-pressed={route.locked ?? false}
              title={
                route.locked
                  ? "Locked: nobody can be added or taken out, and suggested groups leave it alone. Click to unlock."
                  : "Lock this group so nobody is added or taken out by mistake"
              }
              className={`rounded px-2 py-1.5 text-xs font-medium ${
                route.locked
                  ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {route.locked ? "Locked" : "Lock"}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              disabled={route.locked}
              title={
                route.locked ? "Unlock this group to delete it" : undefined
              }
              className="rounded px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Delete group
            </button>
            {stats && (
              <span
                title={
                  stats.minutes === null
                    ? `Straight-line distance from the pantry through each stop${returnsToPantry(route) ? " and back" : ""}; the street distance shows once directions load`
                    : `Along the streets from the pantry${returnsToPantry(route) ? " and back" : ""}, ${ROUTE_TYPE_LABEL[route.type].toLowerCase()} directions`
                }
                className="ml-auto text-xs text-zinc-500"
              >
                {formatRouteStats(stats)}
              </span>
            )}
          </div>

          {route.type === "walk" &&
            !route.cart &&
            bags >= CART_SUGGESTED_FROM_BAGS && (
              <p className="border-t border-zinc-100 px-3 py-2 text-xs text-zinc-600">
                {plural(bags, "bag")}: offer a cart if one is free. Tick{" "}
                <span className="font-medium">Cart</span> and the route ends
                back at the pantry.
              </p>
            )}

          {directionsTrouble && (
            <div
              role="note"
              title={directionsTrouble.detail}
              className="flex items-start gap-2 border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span className="flex-1">
                Street directions didn&apos;t load: {directionsTrouble.reason}.
                The distance shown is a straight-line estimate. The group and
                its stop order are unchanged.
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRetryDirections();
                }}
                className="shrink-0 rounded border border-amber-300 px-2 py-0.5 font-medium hover:bg-amber-100"
              >
                Try again
              </button>
            </div>
          )}

          <ul className="divide-y divide-zinc-50 border-t border-zinc-100">
            {route.stops.map((stop, index) => (
              <li
                key={stop.delivery.id}
                data-delivery-id={stop.delivery.id}
                draggable
                onDragStart={(e) => handleDragStart(e, stop, index)}
                onDragEnd={() => {
                  setDraggingId(null);
                  clearDrop();
                }}
                {...rowProps(index)}
                className={`flex cursor-grab items-start gap-2 px-3 py-1.5 text-sm transition-colors active:cursor-grabbing ${
                  draggingId === stop.delivery.id ? "opacity-40" : ""
                } ${
                  focusedDeliveryId === stop.delivery.id ? "bg-yellow-100" : ""
                } ${dropLineClass(dropIndex, index, route.stops.length)}`}
              >
                <span
                  aria-hidden
                  title="Drag to change the order, or onto another group"
                  className="mt-0.5 shrink-0 select-none text-zinc-300"
                >
                  ⋮⋮
                </span>
                <input
                  type="checkbox"
                  checked={selectedIds.has(stop.delivery.id)}
                  onChange={() => onToggleSelect(stop.delivery.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${stop.delivery.recipientName || "delivery"}`}
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer"
                />
                <span className="mt-0.5 w-4 shrink-0 text-xs font-medium text-zinc-600">
                  {stop.order}
                </span>
                <div className="min-w-0">
                  <div className="wrap-anywhere font-medium">
                    {stop.delivery.recipientName || "Unnamed recipient"}
                  </div>
                  <div className="truncate text-xs text-zinc-500">
                    {stop.delivery.address}
                    {bagsFor(stop.delivery) > 1 &&
                      ` · ${bagsFor(stop.delivery)} bags`}
                  </div>
                </div>
                <span className="ml-auto flex shrink-0 flex-col">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorder(index, index - 1);
                    }}
                    disabled={index === 0}
                    aria-label={`Move ${stop.delivery.recipientName || "stop"} earlier`}
                    title="Earlier in the order"
                    className="size-7 rounded text-xs leading-4 text-zinc-500 hover:bg-zinc-100 disabled:opacity-25"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorder(index, index + 2);
                    }}
                    disabled={index === route.stops.length - 1}
                    aria-label={`Move ${stop.delivery.recipientName || "stop"} later`}
                    title="Later in the order"
                    className="size-7 rounded text-xs leading-4 text-zinc-500 hover:bg-zinc-100 disabled:opacity-25"
                  >
                    ▼
                  </button>
                </span>
                {stop.delivery.pantryRoute && (
                  <span
                    title="Route on the pantry's current printed sheets"
                    className={`ml-auto mt-0.5 shrink-0 text-xs ${
                      stop.delivery.pantryRoute === route.name
                        ? "text-zinc-600"
                        : "text-amber-800"
                    }`}
                  >
                    Sheet: {stop.delivery.pantryRoute}
                  </span>
                )}
              </li>
            ))}
            {returnsToPantry(route) && route.stops.length > 0 && (
              <li className="flex items-start gap-2 px-3 py-2 text-sm text-zinc-600">
                <span aria-hidden className="w-4 shrink-0 text-zinc-300">
                  ↩
                </span>
                <span>Back to the pantry with the cart</span>
              </li>
            )}
            <li
              className={`px-3 py-2 text-xs text-zinc-600 ${
                route.stops.length === 0 && dropIndex === 0
                  ? "bg-zinc-100 text-zinc-600"
                  : ""
              }`}
            >
              {route.stops.length === 0
                ? "No stops yet. Use Edit pins and tap pins on the map, or drag a delivery here."
                : "Use the arrows to reorder stops, or drag a delivery here to add it last."}
            </li>
          </ul>
        </>
      )}
    </div>
  );
}
