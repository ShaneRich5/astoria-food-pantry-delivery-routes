import { normalizeRouteStops } from "./routing";
import type { Delivery, Route } from "./types";

/** The parts of a plan a bulk delete changes. */
export interface PlanLists {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
}

export interface DeleteDeliveriesResult extends PlanLists {
  /** The deliveries that were deleted. */
  removed: Delivery[];
  /** Deliveries left alone because their group is locked. */
  keptLocked: { delivery: Delivery; route: Route }[];
}

/**
 * Deletes several deliveries at once: from the delivery list, from their
 * groups and from Not in a group. A locked group's deliveries stay where
 * they are, as they do when someone tries to move them.
 */
export function deleteDeliveries(
  plan: PlanLists,
  deliveryIds: Iterable<string>,
): DeleteDeliveriesResult {
  const wanted = new Set(deliveryIds);
  const keptLocked: DeleteDeliveriesResult["keptLocked"] = [];
  for (const route of plan.routes) {
    if (!route.locked) continue;
    for (const stop of route.stops) {
      if (wanted.delete(stop.delivery.id)) {
        keptLocked.push({ delivery: stop.delivery, route });
      }
    }
  }

  const removed = plan.deliveries.filter((d) => wanted.has(d.id));
  if (removed.length === 0) {
    return { ...plan, removed, keptLocked };
  }
  return {
    deliveries: plan.deliveries.filter((d) => !wanted.has(d.id)),
    // Groups nobody left keep their identity, and their directions.
    routes: plan.routes.map((route) =>
      route.stops.some((s) => wanted.has(s.delivery.id))
        ? {
            ...route,
            stops: normalizeRouteStops(
              route.stops.filter((s) => !wanted.has(s.delivery.id)),
            ),
          }
        : route,
    ),
    unassigned: plan.unassigned.filter((d) => !wanted.has(d.id)),
    removed,
    keptLocked,
  };
}

/**
 * What happens to the deliveries in deleted groups: "unassign" puts them
 * back in Not in a group, as deleting one group does; "delete" deletes
 * them as well.
 */
export type GroupDeliveriesFate = "unassign" | "delete";

export interface DeleteGroupsResult extends PlanLists {
  /** The groups that were deleted. */
  removedRoutes: Route[];
  /** Groups left alone because they're locked. */
  keptLocked: Route[];
  /** How many deliveries were in the deleted groups. */
  deliveryCount: number;
}

/**
 * Deletes several groups at once. Locked groups are left alone, as they
 * are when someone deletes one group.
 */
export function deleteGroups(
  plan: PlanLists,
  routeIds: Iterable<string>,
  fate: GroupDeliveriesFate,
): DeleteGroupsResult {
  const wanted = new Set(routeIds);
  const keptLocked = plan.routes.filter((r) => wanted.has(r.id) && r.locked);
  const removedRoutes = plan.routes.filter(
    (r) => wanted.has(r.id) && !r.locked,
  );
  const removedIds = new Set(removedRoutes.map((r) => r.id));
  const freed = removedRoutes.flatMap((r) => r.stops.map((s) => s.delivery));
  const routes = plan.routes.filter((r) => !removedIds.has(r.id));

  if (fate === "unassign") {
    return {
      deliveries: plan.deliveries,
      routes,
      unassigned: [...plan.unassigned, ...freed],
      removedRoutes,
      keptLocked,
      deliveryCount: freed.length,
    };
  }
  const freedIds = new Set(freed.map((d) => d.id));
  return {
    deliveries: plan.deliveries.filter((d) => !freedIds.has(d.id)),
    routes,
    unassigned: plan.unassigned,
    removedRoutes,
    keptLocked,
    deliveryCount: freed.length,
  };
}
