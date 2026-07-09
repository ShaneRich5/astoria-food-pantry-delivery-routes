import type { Delivery, Route } from "./types";
import { PANTRY } from "./types";
import { normalizeRouteStops } from "./routing";

export function createDeliveryAt(latitude: number, longitude: number): Delivery {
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
      stop.delivery.id === updated.id
        ? { ...stop, delivery: updated }
        : stop,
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
