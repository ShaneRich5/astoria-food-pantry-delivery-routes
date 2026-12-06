"use client";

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
  directionsTrouble,
  onRetryDirections,
}: RoutePanelProps) {
  const shownCount = routes.filter((r) => !hiddenRouteIds.has(r.id)).length;
  // Once any group is hidden, the toggle offers to bring them all back.
  const someHidden = shownCount < routes.length;

  return (
    <section aria-label="Groups" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-700">
          Groups ({routes.length})
          {someHidden && (
            <span className="ml-1 font-normal text-zinc-400">
              · {shownCount} on map
            </span>
          )}
        </h2>
        {routes.length > 0 && (
          <button
            type="button"
            onClick={() => onSetAllVisible(someHidden)}
            aria-pressed={!someHidden}
            title={
              someHidden
                ? "Show every group on the map"
                : "Hide every group, then pick the ones to show"
            }
            className="flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900"
          >
            <VisibilityIcon visible={!someHidden} />
            {someHidden ? "Show all" : "Hide all"}
          </button>
        )}
      </div>

      {routes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
          No groups yet. Press <strong>Create group</strong>, then tap pins on
          the map to put them in it.
        </p>
      ) : (
        routes.map((route) => (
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
            directionsTrouble={directionsTrouble[route.id]}
            onRetryDirections={() => onRetryDirections(route.id)}
          />
        ))
      )}
    </section>
  );
}
