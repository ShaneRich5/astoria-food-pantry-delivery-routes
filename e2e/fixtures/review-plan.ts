/**
 * The one fictional data set behind the redesign review (#50): the
 * before/after screenshots (e2e/screenshots) and the organizer-workflow
 * regression tests both use it. Every name, address and phone number is
 * made up; the points sit around the pantry in Astoria so the map looks
 * like a real delivery day.
 */
import type { Delivery } from "../../lib/types";

function d(
  id: string,
  recipientName: string,
  address: string,
  latitude: number,
  longitude: number,
  extra: Partial<Delivery> = {},
): Delivery {
  return { id, recipientName, address, latitude, longitude, ...extra };
}

/** A walking-sized cluster north-west of the pantry. */
export const NORTH = [
  d(
    "n1",
    "Ada Sample",
    "11 Example Ave, Astoria, NY 11103",
    40.7688,
    -73.9188,
    {
      phone: "555-010-0001",
      deliveryInstructions: "Ring twice",
    },
  ),
  d(
    "n2",
    "Ben Placeholder",
    "15 Example Ave, Astoria, NY 11103",
    40.7695,
    -73.918,
    {
      phone: "555-010-0002",
    },
  ),
  d(
    "n3",
    "Cora Fictional",
    "21 Example Ave, Astoria, NY 11103",
    40.7702,
    -73.9172,
    {
      phone: "555-010-0003",
      unit: "Apt 2F",
    },
  ),
  d(
    "n4",
    "Dev Madeup",
    "27 Example Ave, Astoria, NY 11103",
    40.7709,
    -73.9164,
    {
      phone: "555-010-0004",
      notes: "Leave with neighbor in 2R",
    },
  ),
];

/** Two households in one building: their pins sit exactly on top of each
 * other (see #21). */
export const SAME_ADDRESS = [
  d(
    "s1",
    "Eli Testcase",
    "40 Sample Blvd, Astoria, NY 11103",
    40.7684,
    -73.9122,
    {
      unit: "Apt 1A",
      phone: "555-010-0005",
    },
  ),
  d(
    "s2",
    "Fay Testcase",
    "40 Sample Blvd, Astoria, NY 11103",
    40.7684,
    -73.9122,
    {
      unit: "Apt 3C",
      phone: "555-010-0006",
    },
  ),
];

/** A few stops south-east of the pantry. */
export const EAST = [
  d("e1", "Gus Example", "8 Demo St, Astoria, NY 11103", 40.7632, -73.9128),
  d("e2", "Hana Example", "14 Demo St, Astoria, NY 11103", 40.7625, -73.912),
  d("e3", "Ivo Example", "20 Demo St, Astoria, NY 11103", 40.7618, -73.9112),
];

/** Too far to walk: a bicycle group. */
export const FAR = [
  d("f1", "Jo Faraway", "90 Distant Rd, Astoria, NY 11105", 40.7748, -73.9046, {
    bags: 2,
  }),
  d("f2", "Kit Faraway", "96 Distant Rd, Astoria, NY 11105", 40.7756, -73.9035),
];

/** What the planner holds before the CSV import. */
export const INITIAL_DELIVERIES = [...NORTH, ...SAME_ADDRESS, ...EAST, ...FAR];

/** Three more deliveries that arrive by CSV import, west of the pantry. */
export const IMPORT_CSV = [
  "Name,Address,Unit,Phone 1,Delivery Instructions,Latitude,Longitude",
  'Lia Imported,"5 Template Pl, Astoria, NY 11103",,555-010-0011,Side door,40.7648,-73.9214',
  'Max Imported,"9 Template Pl, Astoria, NY 11103",Apt 4,555-010-0012,,40.7641,-73.9222',
  'Nia Imported,"13 Template Pl, Astoria, NY 11103",,555-010-0013,,40.7634,-73.923',
].join("\n");

export const IMPORTED_NAMES = ["Lia Imported", "Max Imported", "Nia Imported"];

/**
 * A browser's saved plan with nothing grouped yet, as both the old and the
 * new planner read it. `deliverySource: "mock"` keeps the planner from
 * swapping in its own sample deliveries.
 */
export function ungroupedPlan() {
  return {
    deliveries: INITIAL_DELIVERIES,
    routes: [],
    unassigned: INITIAL_DELIVERIES,
    settings: {},
    deliverySource: "mock",
  };
}

export const STORAGE_KEY = "astoria-route-planner";
