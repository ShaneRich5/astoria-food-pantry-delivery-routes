import type { Delivery, Route } from "./types";
import { PANTRY } from "./types";
import { normalizeRouteStops } from "./routing";
import { routeTypeFromName } from "./sheets/routesFromSheet";

export function createDeliveryAt(
  latitude: number,
  longitude: number,
): Delivery {
  return {
    id: `delivery-${Date.now()}`,
    recipientName: "",
    address: "",
    latitude,
    longitude,
  };
}

export function createEmptyDelivery(): Delivery {
  return createDeliveryAt(PANTRY.latitude, PANTRY.longitude);
}

export function applyDeliveryUpdate(
  deliveries: Delivery[],
  routes: Route[],
  unassigned: Delivery[],
  updated: Delivery,
): {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
} {
  const nextDeliveries = deliveries.map((d) =>
    d.id === updated.id ? updated : d,
  );
  const nextRoutes = routes.map((route) => ({
    ...route,
    stops: route.stops.map((stop) =>
      stop.delivery.id === updated.id ? { ...stop, delivery: updated } : stop,
    ),
  }));
  const nextUnassigned = unassigned.map((d) =>
    d.id === updated.id ? updated : d,
  );
  return {
    deliveries: nextDeliveries,
    routes: nextRoutes,
    unassigned: nextUnassigned,
  };
}

export function removeDelivery(
  deliveries: Delivery[],
  routes: Route[],
  unassigned: Delivery[],
  deliveryId: string,
): {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
} {
  return {
    deliveries: deliveries.filter((d) => d.id !== deliveryId),
    routes: routes.map((route) => ({
      ...route,
      stops: normalizeRouteStops(
        route.stops.filter((s) => s.delivery.id !== deliveryId),
      ),
    })),
    unassigned: unassigned.filter((d) => d.id !== deliveryId),
  };
}

/**
 * After saving to a sheet: points each delivery at the row it was written
 * to, and its sheet route at the route it was saved on, so the "Sheet:"
 * labels and the next save match the sheet.
 */
export function applySavedRows(
  deliveries: Delivery[],
  routes: Route[],
  unassigned: Delivery[],
  rowByDeliveryId: Record<string, number>,
): {
  deliveries: Delivery[];
  routes: Route[];
  unassigned: Delivery[];
} {
  const routeNameById = new Map(
    routes.flatMap((r) => r.stops.map((s) => [s.delivery.id, r.name])),
  );
  const update = (delivery: Delivery): Delivery => {
    const next = { ...delivery, sheetRow: rowByDeliveryId[delivery.id] };
    const routeName = routeNameById.get(delivery.id);
    if (routeName) {
      next.pantryRoute = routeName;
    } else if (next.pantryRoute && routeTypeFromName(next.pantryRoute)) {
      // Saved with no route. Driver routes and the like were kept.
      delete next.pantryRoute;
    }
    return next;
  };
  return {
    deliveries: deliveries.map(update),
    routes: routes.map((route) => ({
      ...route,
      stops: route.stops.map((stop) => ({
        ...stop,
        delivery: update(stop.delivery),
      })),
    })),
    unassigned: unassigned.map(update),
  };
}
