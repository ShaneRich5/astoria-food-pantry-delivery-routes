import { getRouteColor } from "@/lib/colors";
import { DEFAULT_SETTINGS, RADIUS_GUIDES_VERSION } from "@/lib/types";
import type { Delivery, Route, Settings } from "@/lib/types";
import type { PlannerState } from "./adapter";

/**
 * Brings a saved plan, from any earlier version of the planner, up to the
 * current shape without losing anything in it:
 *
 * - settings saved before a setting existed take its default;
 * - settings saved before the current ring defaults show the bicycle ring
 *   and drop the driving distance nobody chose (see RADIUS_GUIDES_VERSION);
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
  const saved: Partial<Settings> = raw.settings ?? {};
  const settings: Settings = { ...DEFAULT_SETTINGS, ...saved };
  if ((saved.radiusGuidesVersion ?? 0) < RADIUS_GUIDES_VERSION) {
    // Earlier versions saved the bicycle ring as off because that was the
    // default, so show its recommended distance once. Turning it off again
    // is saved with the new version and sticks.
    settings.showBikeRadius = true;
    // Driving used to start at 3 mi without anyone choosing it; a driving
    // ring someone turned on keeps its distance.
    if (!settings.showDriveRadius && settings.driveRadiusMiles === 3) {
      delete settings.driveRadiusMiles;
    }
    settings.radiusGuidesVersion = RADIUS_GUIDES_VERSION;
  }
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
