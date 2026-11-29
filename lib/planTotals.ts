import type { Delivery, Route } from "./types";

/** Bags for one delivery; one when the delivery doesn't say. */
export function bagsFor(delivery: Delivery): number {
  return delivery.bags && delivery.bags > 0 ? delivery.bags : 1;
}

export function routeBags(route: Route): number {
  return route.stops.reduce((sum, stop) => sum + bagsFor(stop.delivery), 0);
}

export interface PlanCounts {
  total: number;
  inGroups: number;
  notInGroup: number;
  groups: number;
}

export function planCounts(
  routes: Route[],
  unassigned: Delivery[],
): PlanCounts {
  const inGroups = routes.reduce((sum, r) => sum + r.stops.length, 0);
  return {
    total: inGroups + unassigned.length,
    inGroups,
    notInGroup: unassigned.length,
    groups: routes.length,
  };
}

/** "1 stop", "3 stops"; "1 bag", "4 bags". */
export function plural(
  count: number,
  word: string,
  pluralWord = `${word}s`,
): string {
  return `${count} ${count === 1 ? word : pluralWord}`;
}
