import { getRouteColor } from "@/lib/colors";
import { normalizeRouteStops } from "@/lib/routing";
import type { Delivery, Route, RouteType } from "@/lib/types";

/** "Walker 3" → walk, "Biker 1" → bike. Other routes ("Driver 1") have no
 * planner equivalent. */
export function routeTypeFromName(name: string): RouteType | null {
  if (/^walk/i.test(name)) return "walk";
  if (/^bik/i.test(name)) return "bike";
  return null;
}

function routeNumber(name: string): number {
  const match = /(\d+)\s*$/.exec(name);
  return match ? Number(match[1]) : Infinity;
}

/**
 * Rebuilds the routes a sheet already lays out in its Route and Stop
 * columns, so opening a sheet shows the plan it holds instead of a blank
 * one. Deliveries on routes the planner can't model (drivers) or on no route
 * come back as unassigned, still labelled with their sheet route.
 */
export function routesFromSheet(
  placed: { delivery: Delivery; route?: string; stop?: number }[],
): { routes: Route[]; unassigned: Delivery[] } {
  const byName = new Map<
    string,
    { type: RouteType; entries: { delivery: Delivery; stop: number }[] }
  >();
  const unassigned: Delivery[] = [];

  placed.forEach(({ delivery, route, stop }, index) => {
    const type = route ? routeTypeFromName(route) : null;
    if (!route || !type) {
      unassigned.push(delivery);
      return;
    }
    const group = byName.get(route) ?? { type, entries: [] };
    // Rows without a Stop number keep their sheet order, after numbered ones.
    group.entries.push({ delivery, stop: stop ?? 1e6 + index });
    byName.set(route, group);
  });

  const typeOrder: RouteType[] = ["walk", "bike"];
  const routes = [...byName.entries()]
    .sort(
      ([nameA, a], [nameB, b]) =>
        typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type) ||
        routeNumber(nameA) - routeNumber(nameB) ||
        nameA.localeCompare(nameB),
    )
    .map(([name, { type, entries }], index): Route => {
      const stops = entries
        .sort((a, b) => a.stop - b.stop)
        .map(({ delivery }, order) => ({ delivery, order }));
      return {
        id: `sheet-${index}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name,
        type,
        color: getRouteColor(index),
        stops: normalizeRouteStops(stops),
      };
    });

  return { routes, unassigned };
}
