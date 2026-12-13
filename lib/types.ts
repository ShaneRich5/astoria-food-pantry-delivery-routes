export type ContactMethod = "call" | "text" | "either";

export interface Delivery {
  id: string;
  recipientName: string;
  address: string;
  /** Apartment, floor or "Basement"; printed under the address. */
  unit?: string;
  latitude: number;
  longitude: number;
  phone?: string;
  altPhone?: string;
  /** How the recipient prefers to be reached. Unset means unknown. */
  contactMethod?: ContactMethod;
  /** One or more languages, comma-separated (e.g. "English, Arabic"). */
  language?: string;
  deliveryInstructions?: string;
  notes?: string;
  /**
   * Route this delivery is on in the pantry's current printed sheets (e.g.
   * "Walker 3"). Generated routes take the name they share the most stops
   * with, so the planner and the sheets can be compared side by side.
   */
  pantryRoute?: string;
  /**
   * The row of the connected Google Sheet this delivery came from. Saving
   * back rewrites that row, so columns the planner doesn't know about
   * survive. Unset for deliveries added in the planner.
   */
  sheetRow?: number;
  /**
   * Bags going to this delivery. Unset means one bag, which is what every
   * delivery saved before this field existed carries.
   */
  bags?: number;
}

export interface RouteStop {
  delivery: Delivery;
  order: number;
}

/**
 * How a group travels. "walk" and "bike" are what plans saved before car
 * groups existed carry, so those values must not change. Walkers with a
 * cart are a walking group with `cart` set, not a mode of their own; plans
 * saved with "cart" groups are brought over by migratePlannerState.
 */
export type RouteType = "walk" | "bike" | "car";

/** Every travel mode, in the order the planner offers them. */
export const ROUTE_TYPES: RouteType[] = ["walk", "bike", "car"];

/**
 * From this many bags, a walking group is offered a cart if the pantry has
 * one free. It's a suggestion only: nothing stops a group from going
 * without one.
 */
export const CART_SUGGESTED_FROM_BAGS = 3;

/**
 * Whether a group's trip ends back at the pantry. Walkers given a cart
 * bring it back; everyone else finishes at their last stop.
 */
export function returnsToPantry(route: Pick<Route, "type" | "cart">): boolean {
  return route.type === "walk" && route.cart === true;
}

export interface RouteGeometry {
  /** Ordered [lat, lng] pairs following real streets. */
  path: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  /** Route type + stop ids/coords in order; used to detect staleness. */
  stopIdsSignature: string;
}

export interface Route {
  id: string;
  name: string;
  type: RouteType;
  color: string;
  stops: RouteStop[];
  geometry?: RouteGeometry;
  /** Recompute leaves a locked route, and the deliveries on it, alone. */
  locked?: boolean;
  /**
   * A walking group that takes one of the pantry's carts. They bring it
   * back, so the trip ends at the pantry (see returnsToPantry). Ignored on
   * other travel modes.
   */
  cart?: boolean;
}

/** How walking deliveries are split into routes (see GROUPING_METHODS). */
export type GroupingMethod = "proximity" | "balanced" | "sweep";

export interface Settings {
  /**
   * Radius guides: straight-line circles around the pantry, drawn only when
   * their show… setting is on. They never change a group. Suggest groups
   * also reads the walking and bicycle distances.
   */
  walkRadiusMiles: number;
  bikeRadiusMiles: number;
  /** No suggested distance: unset until an organizer types one in. */
  driveRadiusMiles?: number;
  showWalkRadius: boolean;
  showBikeRadius: boolean;
  showDriveRadius: boolean;
  /**
   * Which version of the ring defaults these settings have been brought up
   * to (see migratePlannerState). Missing on plans saved before it existed.
   */
  radiusGuidesVersion?: number;
  dragDeliveriesOnMap: boolean;
  clickMapToAddDelivery: boolean;
  showSelectedRouteOnly: boolean;
  groupingMethod: GroupingMethod;
  /**
   * Shows the tools that delete many groups or deliveries at once. Off by
   * default so everyday edits never offer them; turned on for a demo reset
   * or a yearly clean-up.
   */
  showBulkDelete: boolean;
}

export interface Pantry {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export const PANTRY: Pantry = {
  name: "Astoria Food Pantry",
  address: "25-82 Steinway St, Astoria, NY 11103",
  latitude: 40.7660749,
  longitude: -73.9160872,
};

/** Bump when the ring defaults change in a way saved plans should pick up. */
export const RADIUS_GUIDES_VERSION = 2;

/**
 * Defaults for a browser that has never saved a plan. Saved settings win
 * (see migratePlannerState), so anyone who already set a distance keeps it.
 */
export const DEFAULT_SETTINGS: Settings = {
  // The recommended walking and bicycle distances (see RADIUS_GUIDES) are
  // on show from the start; driving has no suggested distance.
  walkRadiusMiles: 0.5,
  // The pantry's own bike routes reach about 1.7 mi; much past 2 mi the
  // circle takes in Manhattan, the islands and LaGuardia.
  bikeRadiusMiles: 2,
  showWalkRadius: true,
  showBikeRadius: true,
  showDriveRadius: false,
  radiusGuidesVersion: RADIUS_GUIDES_VERSION,
  dragDeliveriesOnMap: false,
  clickMapToAddDelivery: false,
  showSelectedRouteOnly: false,
  groupingMethod: "proximity",
  showBulkDelete: false,
};

export interface DeliveryWithMeta extends Delivery {
  distanceMiles: number;
}

export type DeliveryTypeOverrides = Record<string, RouteType>;

export interface RoutePlan {
  routes: Route[];
  unassigned: Delivery[];
}
