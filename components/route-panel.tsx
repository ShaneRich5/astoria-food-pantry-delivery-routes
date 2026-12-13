"use client";

import { useState } from "react";
import { Icon } from "@/components/pantry-icons";
import type { GroupDeliveriesFate } from "@/lib/bulkDelete";
import { plural } from "@/lib/planTotals";
import type { Route, RouteType } from "@/lib/types";
import type { DragPayload } from "./route-card";
import { RouteCard } from "./route-card";
import { VisibilityIcon } from "./visibility-icon";

interface RoutePanelProps {
  routes: Route[];
  selectedRouteId: string | null;
  assignRouteId: string | null;
  selectedIds: Set<string>;
  /** A pin just clicked on the map, highlighted in its group. */
  focusedDeliveryId?: string | null;
  /** Groups left off the map. */
  hiddenRouteIds: Set<string>;
  onToggleSelect: (deliveryId: string) => void;
  onToggleAssign: (routeId: string) => void;
  onToggleVisible: (routeId: string) => void;
  onSetAllVisible: (visible: boolean) => void;
  onSelectRoute: (routeId: string | null) => void;
  onRenameRoute: (routeId: string, name: string) => void;
  onChangeRouteType: (routeId: string, type: RouteType) => void;
  /** Gives a walking group a cart, or takes it away. */
  onSetRouteCart: (routeId: string, cart: boolean) => void;
  onMoveDelivery: (
    payload: DragPayload,
    toRouteId: string,
    toIndex: number,
  ) => void;
  onReorderStop: (routeId: string, fromIndex: number, toIndex: number) => void;
  onAutoOrderRoute: (routeId: string) => void;
  onToggleRouteLock: (routeId: string) => void;
  onDeleteRoute: (routeId: string) => void;
  /** Show bulk delete is on: groups can be checked and deleted together. */
  bulkDelete: boolean;
  /** Deletes the checked groups. Returns whether anything was deleted, so
   * the checkboxes can be put away. */
  onDeleteRoutes: (routeIds: string[], fate: GroupDeliveriesFate) => boolean;
  /** Groups whose street directions didn't load, and why. */
  directionsTrouble: Record<string, { reason: string; detail?: string }>;
  onRetryDirections: (routeId: string) => void;
}

/** The organizer's groups: one short card each, opened one at a time. */
export function RoutePanel({
  routes,
  selectedRouteId,
  assignRouteId,
  selectedIds,
  focusedDeliveryId,
  hiddenRouteIds,
  onToggleSelect,
  onToggleAssign,
  onToggleVisible,
  onSetAllVisible,
  onSelectRoute,
  onRenameRoute,
  onChangeRouteType,
  onSetRouteCart,
  onMoveDelivery,
  onReorderStop,
  onAutoOrderRoute,
  onToggleRouteLock,
  onDeleteRoute,
  bulkDelete,
  onDeleteRoutes,
  directionsTrouble,
  onRetryDirections,
}: RoutePanelProps) {
  const [checking, setChecking] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  // Checkboxes only while bulk delete is on; groups deleted or locked since
  // they were checked drop out.
  const selecting = bulkDelete && checking;
  const deletable = routes.filter((r) => !r.locked);
  const checked = deletable.filter((r) => checkedIds.has(r.id));
  const allChecked =
    deletable.length > 0 && checked.length === deletable.length;

  function stopSelecting() {
    setChecking(false);
    setCheckedIds(new Set());
  }

  function toggleChecked(routeId: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(routeId)) next.add(routeId);
      return next;
    });
  }

  function deleteChecked(fate: GroupDeliveriesFate) {
    if (
      onDeleteRoutes(
        checked.map((r) => r.id),
        fate,
      )
    ) {
      stopSelecting();
    }
  }

  const shownCount = routes.filter((r) => !hiddenRouteIds.has(r.id)).length;
  // Once any group is hidden, the toggle offers to bring them all back.
  const someHidden = shownCount < routes.length;

  if (!routes.length) return null;
  return (
    <section aria-label="Groups" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-700">
          Groups ({routes.length})
          {someHidden && (
            <span className="ml-1 font-normal text-zinc-600">
              · {shownCount} on map
            </span>
          )}
        </h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSetAllVisible(someHidden)}
            aria-pressed={!someHidden}
            title={
              someHidden
                ? "Show every group on the map"
                : "Hide every group, then pick the ones to show"
            }
            className="flex min-h-8 items-center gap-1 text-[13px] text-zinc-600 hover:text-zinc-900"
          >
            <VisibilityIcon visible={!someHidden} />
            {someHidden ? "Show all" : "Hide all"}
          </button>
          {bulkDelete && (
            <button
              type="button"
              onClick={() => (selecting ? stopSelecting() : setChecking(true))}
              aria-pressed={selecting}
              title="Check groups to delete several at once"
              className="flex min-h-8 items-center gap-1 text-[13px] text-zinc-600 hover:text-zinc-900"
            >
              <Icon name={selecting ? "close" : "trash"} size={15} />
              {selecting ? "Done" : "Select"}
            </button>
          )}
        </div>
      </div>

      {selecting && (
        <div
          role="group"
          aria-label="Delete groups"
          className="space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-2.5 text-[13px]"
        >
          <label className="flex cursor-pointer items-center gap-2 font-medium text-zinc-800">
            <input
              type="checkbox"
              checked={allChecked}
              disabled={deletable.length === 0}
              onChange={() =>
                setCheckedIds(
                  allChecked ? new Set() : new Set(deletable.map((r) => r.id)),
                )
              }
              className="size-4"
            />
            Select all
            <span className="ml-auto font-normal text-zinc-600">
              {plural(checked.length, "group")} checked
              {deletable.length < routes.length &&
                ` · locked groups can't be deleted`}
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => deleteChecked("unassign")}
              disabled={checked.length === 0}
              title="The groups go; their deliveries go back to Not in a group"
              className="plan-button danger flex-1"
            >
              Delete groups
            </button>
            <button
              type="button"
              onClick={() => deleteChecked("delete")}
              disabled={checked.length === 0}
              title="The groups and every delivery in them are deleted"
              className="plan-button danger flex-1"
            >
              Delete groups and deliveries
            </button>
          </div>
        </div>
      )}

      {routes.map((route) => (
        <RouteCard
          key={route.id}
          route={route}
          selected={selectedRouteId === route.id}
          assigning={assignRouteId === route.id}
          visible={!hiddenRouteIds.has(route.id)}
          selectedIds={selectedIds}
          focusedDeliveryId={focusedDeliveryId}
          onToggleSelect={onToggleSelect}
          onToggleAssign={() => onToggleAssign(route.id)}
          onToggleVisible={() => onToggleVisible(route.id)}
          onSelect={() =>
            onSelectRoute(selectedRouteId === route.id ? null : route.id)
          }
          onRename={(name) => onRenameRoute(route.id, name)}
          onChangeType={(type) => onChangeRouteType(route.id, type)}
          onSetCart={(cart) => onSetRouteCart(route.id, cart)}
          onDrop={(payload, toIndex) =>
            onMoveDelivery(payload, route.id, toIndex)
          }
          onReorder={(fromIndex, toIndex) =>
            onReorderStop(route.id, fromIndex, toIndex)
          }
          onAutoOrder={() => onAutoOrderRoute(route.id)}
          onToggleLock={() => onToggleRouteLock(route.id)}
          onDelete={() => onDeleteRoute(route.id)}
          checkbox={
            selecting
              ? {
                  checked: !route.locked && checkedIds.has(route.id),
                  onChange: () => toggleChecked(route.id),
                }
              : undefined
          }
          directionsTrouble={directionsTrouble[route.id]}
          onRetryDirections={() => onRetryDirections(route.id)}
        />
      ))}
    </section>
  );
}
