import type { Delivery, Route, RouteType } from "./types";

/** How each kind of group travels, in plain words. */
export const ROUTE_TYPE_LABEL: Record<RouteType, string> = {
  walk: "Walking",
  bike: "Bicycle",
  car: "Car",
};

/** "Walking with a cart" for a walking group that takes one; otherwise
 * the travel mode as in ROUTE_TYPE_LABEL. */
export function routeModeLabel(route: Pick<Route, "type" | "cart">): string {
  return route.type === "walk" && route.cart
    ? "Walking with a cart"
    : ROUTE_TYPE_LABEL[route.type];
}

/** Matches the pantry's printed sheets: "Walker 1", "Biker 2", … */
const NAME_PREFIX: Record<RouteType, string> = {
  walk: "Walker",
  bike: "Biker",
  car: "Driver",
};

/** The N in "Walker N" / "Biker N" for this type, or null for any other name. */
function routeNumber(name: string, type: RouteType): number | null {
  const match = /^(\w+) (\d+)$/.exec(name);
  return match && match[1] === NAME_PREFIX[type] ? Number(match[2]) : null;
}

export function routeName(type: RouteType, number: number): string {
  return `${NAME_PREFIX[type]} ${number}`;
}

/** False once someone has given the route a name of their own. */
export function isAutoRouteName(name: string, type: RouteType): boolean {
  return routeNumber(name, type) !== null;
}

/** The next "Walker N" / "Biker N" after every number already in use. */
export function nextRouteName(routes: Route[], type: RouteType): string {
  const used = routes.map((r) => routeNumber(r.name, type) ?? 0);
  return routeName(type, Math.max(0, ...used) + 1);
}

/**
 * Name freshly generated routes. Each takes the pantry route name its stops
 * overlap most (see Delivery.pantryRoute), largest overlap first; the rest are
 * numbered after the pantry's highest number so no name points at a
 * different sheet. Returns walk then bike routes, each in number order.
 */
export function nameGeneratedRoutes(
  routes: Route[],
  deliveries: Delivery[],
): Route[] {
  return (["walk", "bike"] as const).flatMap((type) => {
    const typed = routes.filter((r) => r.type === type);

    const overlaps: { routeId: string; name: string; count: number }[] = [];
    for (const route of typed) {
      const counts = new Map<string, number>();
      for (const { delivery } of route.stops) {
        const name = delivery.pantryRoute;
        if (name && isAutoRouteName(name, type)) {
          counts.set(name, (counts.get(name) ?? 0) + 1);
        }
      }
      for (const [name, count] of counts) {
        overlaps.push({ routeId: route.id, name, count });
      }
    }
    overlaps.sort(
      (a, b) =>
        b.count - a.count ||
        (routeNumber(a.name, type) ?? 0) - (routeNumber(b.name, type) ?? 0),
    );

    const names = new Map<string, string>();
    const taken = new Set<string>();
    for (const { routeId, name } of overlaps) {
      if (names.has(routeId) || taken.has(name)) continue;
      names.set(routeId, name);
      taken.add(name);
    }

    const pantryNumbers = deliveries.map((d) =>
      d.pantryRoute ? (routeNumber(d.pantryRoute, type) ?? 0) : 0,
    );
    let next = Math.max(0, ...pantryNumbers) + 1;
    return typed
      .map((route) => ({
        ...route,
        name: names.get(route.id) ?? routeName(type, next++),
      }))
      .sort(
        (a, b) =>
          (routeNumber(a.name, type) ?? 0) - (routeNumber(b.name, type) ?? 0),
      );
  });
}
