"use client";

import type { Route, RouteType } from "@/lib/types";
import type { DragPayload } from "./route-card";
import { RouteCard } from "./route-card";

interface RoutePanelProps {
  routes: Route[];
  selectedRouteId: string | null;
  assignRouteId: string | null;
  selectedIds: Set<string>;
  onToggleSelect: (deliveryId: string) => void;
  onToggleAssign: (routeId: string) => void;
  onSelectRoute: (routeId: string | null) => void;
  onRenameRoute: (routeId: string, name: string) => void;
  onChangeRouteType: (routeId: string, type: RouteType) => void;
  onAddRoute: (type: RouteType) => void;
  onMoveDelivery: (
    payload: DragPayload,
    toRouteId: string,
    toIndex: number,
  ) => void;
  onReorderStop: (routeId: string, fromIndex: number, toIndex: number) => void;
}

export function RoutePanel({
  routes,
  selectedRouteId,
  assignRouteId,
  selectedIds,
  onToggleSelect,
  onToggleAssign,
  onSelectRoute,
  onRenameRoute,
  onChangeRouteType,
  onAddRoute,
  onMoveDelivery,
  onReorderStop,
}: RoutePanelProps) {
  const walkRoutes = routes.filter((r) => r.type === "walk");
  const bikeRoutes = routes.filter((r) => r.type === "bike");

  function renderSection(title: string, sectionRoutes: Route[]) {
    if (sectionRoutes.length === 0) return null;
    return (
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
          {title}
        </h3>
        {sectionRoutes.map((route) => (
          <RouteCard
            key={route.id}
            route={route}
            selected={selectedRouteId === route.id}
            assigning={assignRouteId === route.id}
            selectedIds={selectedIds}
            onToggleSelect={onToggleSelect}
            onToggleAssign={() => onToggleAssign(route.id)}
            onSelect={() =>
              onSelectRoute(selectedRouteId === route.id ? null : route.id)
            }
            onRename={(name) => onRenameRoute(route.id, name)}
            onChangeType={(type) => onChangeRouteType(route.id, type)}
            onDrop={(payload, toIndex) =>
              onMoveDelivery(payload, route.id, toIndex)
            }
            onReorder={(fromIndex, toIndex) =>
              onReorderStop(route.id, fromIndex, toIndex)
            }
          />
        ))}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Routes ({routes.length})
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddRoute("walk")}
            className="text-xs text-zinc-600 hover:text-zinc-900"
          >
            + Walk
          </button>
          <button
            type="button"
            onClick={() => onAddRoute("bike")}
            className="text-xs text-zinc-600 hover:text-zinc-900"
          >
            + Bike
          </button>
          {selectedRouteId && (
            <button
              type="button"
              onClick={() => onSelectRoute(null)}
              className="text-xs text-zinc-500 hover:text-zinc-800"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {routes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500">
          Generate routes, or add a walk/bike group and click pins on the map to
          fill it.
        </p>
      ) : (
        <>
          {renderSection("Walking", walkRoutes)}
          {renderSection("Biking", bikeRoutes)}
        </>
      )}
    </section>
  );
}
