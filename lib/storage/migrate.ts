import { getRouteColor } from "@/lib/colors";
import { DEFAULT_SETTINGS } from "@/lib/types";
import type { Delivery, Route } from "@/lib/types";
import type { PlannerState } from "./adapter";

/**
 * Brings a saved plan, from any earlier version of the planner, up to the
 * current shape without losing anything in it:
 *
 * - settings saved before a setting existed take its default;
 * - a delivery on more than one group stays on the first one only, since a
 *   stop belongs to at most one group;
 * - a delivery in the list but on no group and not unassigned (how earlier
 *   versions saved deliveries before routes were generated) joins the
 *   deliveries not in a group;
 * - stop numbers are renumbered 1, 2, 3… in the saved order.
 *
 * Group membership and stop order are otherwise left exactly as saved:
 * loading a plan never regroups it.
 */
export function migratePlannerState(raw: PlannerState): PlannerState {
  const settings = { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) };
  return {
    ...raw,
    ...placeEveryDelivery(raw.deliveries, raw.routes, raw.unassigned),
    settings,
  };
}

/**
 * Puts every delivery in exactly one place: on the first group it's on, or
 * else with the deliveries not in a group. Groups keep their stops in
 * order; nothing is regrouped.
 */
export function placeEveryDelivery(
  rawDeliveries: Delivery[] | undefined,
  rawRoutes: Route[] | undefined,
  rawUnassigned: Delivery[] | undefined,
): { deliveries: Delivery[]; routes: Route[]; unassigned: Delivery[] } {
  const seen = new Set<string>();

  const routes: Route[] = (rawRoutes ?? []).map((route, index) => {
    const stops = (route.stops ?? [])
      .filter((stop) => {
        if (!stop?.delivery || seen.has(stop.delivery.id)) return false;
        seen.add(stop.delivery.id);
        return true;
      })
      .map((stop, i) => ({ ...stop, order: i + 1 }));
    return {
      ...route,
      color: route.color || getRouteColor(index),
      stops,
    };
  });

  const unassigned: Delivery[] = [];
  for (const delivery of rawUnassigned ?? []) {
    if (seen.has(delivery.id)) continue;
    seen.add(delivery.id);
    unassigned.push(delivery);
  }

  const deliveries = rawDeliveries ?? [];
  for (const delivery of deliveries) {
    if (seen.has(delivery.id)) continue;
    seen.add(delivery.id);
    unassigned.push(delivery);
  }

  return { deliveries, routes, unassigned };
}
