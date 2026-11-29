import type { Page } from "@playwright/test";
import type { PlannerState } from "../../lib/storage";
import { DEFAULT_SETTINGS } from "../../lib/types";
import type { Delivery, Route, RouteType } from "../../lib/types";

/** Fictional people and addresses only. */
export function fakeDelivery(n: number, extra: Partial<Delivery> = {}) {
  return {
    id: `d${n}`,
    recipientName: `Test Person ${n}`,
    address: `${10 + n} Example Ave, Astoria, NY 11103`,
    latitude: 40.766 + n * 0.0005,
    longitude: -73.916 - n * 0.0005,
    phone: `555-010-${String(n).padStart(4, "0")}`,
    ...extra,
  } satisfies Delivery;
}

export function fakeRoute(
  id: string,
  name: string,
  deliveries: Delivery[],
  type: RouteType = "walk",
): Route {
  return {
    id,
    name,
    type,
    color: "#2563eb",
    stops: deliveries.map((delivery, i) => ({ delivery, order: i + 1 })),
  };
}

export function fakePlan(routes: Route[]): PlannerState {
  const deliveries = routes.flatMap((r) => r.stops.map((s) => s.delivery));
  return {
    deliveries,
    routes,
    unassigned: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Three small groups: two walking, one bike, with notes and units. */
export const THREE_GROUPS = fakePlan([
  fakeRoute("walk-a", "Walker A", [
    fakeDelivery(1, {
      unit: "Apt 2F",
      deliveryInstructions: "Ring twice",
      contactMethod: "text",
      language: "English, Spanish",
    }),
    fakeDelivery(2, { notes: "Leave with neighbor in 2R" }),
    fakeDelivery(3),
  ]),
  fakeRoute("walk-b", "Walker B", [fakeDelivery(4), fakeDelivery(5)]),
  fakeRoute("bike-c", "Biker C", [fakeDelivery(6), fakeDelivery(7)], "bike"),
  fakeRoute("empty", "Empty route", []),
]);

/** One group long enough to need several pages. */
export const LONG_GROUP = fakePlan([
  fakeRoute(
    "long",
    "Long Walker",
    Array.from({ length: 45 }, (_, i) =>
      fakeDelivery(i + 1, {
        unit: `Apt ${i + 1}`,
        deliveryInstructions:
          "Buzz the side door; the front buzzer is broken. Wait a minute.",
        notes: i % 3 === 0 ? "Fictional note that runs a little long" : "",
      }),
    ),
  ),
]);

export async function seedPlan(page: Page, plan: PlannerState) {
  await page.addInitScript((state) => {
    window.localStorage.setItem("astoria-route-planner", state);
  }, JSON.stringify(plan));
}

/** Pages in a PDF Playwright made (one /Type /Page object per page). */
export function pdfPageCount(pdf: Buffer): number {
  return pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g)?.length ?? 0;
}
