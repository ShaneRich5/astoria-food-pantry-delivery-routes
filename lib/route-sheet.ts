import { ROUTE_TYPE_LABEL, routeModeLabel } from "./routeNames";
import { formatRouteStats, routeStats } from "./routeStats";
import { returnsToPantry } from "./types";
import type { ContactMethod, Pantry, Route, RouteType } from "./types";
import { bagsFor } from "./planTotals";

/**
 * The read-only "route sheet" for one group: what a volunteer needs to do
 * the deliveries, in stop order, and nothing else. Print and share views
 * both render from this so they always agree with the planner.
 */
export interface RouteSheet {
  id: string;
  name: string;
  type: RouteType;
  /** "Walking", "Walking with a cart", "Bicycle" or "Car" (same words as
   * the planner). */
  modeLabel: string;
  color: string;
  stopCount: number;
  /** Each delivery is one bag (see BAGS_PER_DELIVERY). */
  bagTotal: number;
  /** e.g. "1.3 mi · 25 min" or "~0.7 mi straight line". */
  distanceLabel: string | null;
  start: { name: string; address: string };
  /** Where the trip ends after the last stop: the pantry, for walkers
   * bringing a cart back. Null when they finish at the last stop. */
  returnTo: { name: string; address: string } | null;
  stops: RouteSheetStop[];
}

export interface RouteSheetStop {
  /** 1-based position in the route, as volunteers see it. */
  number: number;
  recipientName: string;
  address: string;
  unit?: string;
  latitude: number;
  longitude: number;
  phones: string[];
  contactMethod?: ContactMethod;
  languages: string[];
  deliveryInstructions?: string;
  notes?: string;
  bags: number;
}

/**
 * Bags for a delivery that doesn't say (see Delivery.bags and bagsFor):
 * the pantry packs one bag per household.
 */
export const BAGS_PER_DELIVERY = 1;

/** Same words as the planner, so print and share never disagree with it. */
export const MODE_LABELS: Record<RouteType, string> = ROUTE_TYPE_LABEL;

export const CONTACT_LABELS: Record<ContactMethod, string> = {
  call: "Call",
  text: "Text",
  either: "Call or text",
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function splitLanguages(language: string | undefined): string[] {
  return (language ?? "")
    .split(",")
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Builds the sheet for one route. Stops keep the route's array order, which
 * is the order the planner shows and edits (the `order` field can lag
 * behind it mid-edit), and are numbered from 1.
 */
export function buildRouteSheet(route: Route, pantry: Pantry): RouteSheet {
  const stops: RouteSheetStop[] = route.stops.map(({ delivery: d }, index) => {
    const phones = [clean(d.phone), clean(d.altPhone)].filter(
      (p): p is string => Boolean(p),
    );
    return {
      number: index + 1,
      recipientName: clean(d.recipientName) ?? "Unnamed",
      address: clean(d.address) ?? "No address",
      unit: clean(d.unit),
      latitude: d.latitude,
      longitude: d.longitude,
      phones: [...new Set(phones)],
      contactMethod: d.contactMethod,
      languages: splitLanguages(d.language),
      deliveryInstructions: clean(d.deliveryInstructions),
      notes: clean(d.notes),
      bags: bagsFor(d),
    };
  });
  const stats = routeStats(route, pantry);
  return {
    id: route.id,
    name: route.name,
    type: route.type,
    modeLabel: routeModeLabel(route),
    color: route.color,
    stopCount: stops.length,
    bagTotal: stops.reduce((sum, stop) => sum + stop.bags, 0),
    distanceLabel: stats ? formatRouteStats(stats) : null,
    start: { name: pantry.name, address: pantry.address },
    returnTo: returnsToPantry(route)
      ? { name: pantry.name, address: pantry.address }
      : null,
    stops,
  };
}

/**
 * Sheets for every route that has stops, in the planner's route order, or
 * just the one with `routeId` when given. An unknown id yields none.
 */
export function buildRouteSheets(
  routes: Route[],
  pantry: Pantry,
  routeId?: string | null,
): RouteSheet[] {
  return routes
    .filter((r) => r.stops.length > 0)
    .filter((r) => !routeId || r.id === routeId)
    .map((r) => buildRouteSheet(r, pantry));
}
