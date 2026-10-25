import type { ContactMethod, Delivery, Route } from "@/lib/types";
import {
  cellText,
  findColumns,
  parseContactMethod,
  type Field,
} from "./parseDeliveryRows";
import { routeTypeFromName } from "./routesFromSheet";
import type { SheetSnapshot } from "./types";

type Snapshot = Pick<
  SheetSnapshot,
  "header" | "rows" | "headerRow" | "keptRows"
>;

const CONTACT_LABELS: Record<ContactMethod, string> = {
  call: "Call",
  text: "Text",
  either: "Either",
};

type TextKey =
  | "recipientName"
  | "address"
  | "unit"
  | "phone"
  | "altPhone"
  | "language"
  | "deliveryInstructions"
  | "notes";

const TEXT_FIELDS: [Field, TextKey][] = [
  ["name", "recipientName"],
  ["address", "address"],
  ["unit", "unit"],
  ["phone", "phone"],
  ["altPhone", "altPhone"],
  ["language", "language"],
  ["instructions", "deliveryInstructions"],
  ["notes", "notes"],
];

export interface RouteRows {
  /** The whole tab, header first. */
  values: unknown[][];
  /** Where each delivery's row ended up (header is row 1). */
  rowByDeliveryId: Record<string, number>;
  /** Where the rows the planner didn't load ended up. */
  keptRows: number[];
}

/**
 * Turns the plan back into sheet rows, in the loaded tab's own columns.
 * Each delivery reuses its original row and only the cells the planner
 * changed are rewritten, so columns it doesn't read and wording it
 * doesn't model ("Unknown", "Unconfirmed") come through untouched.
 *
 * Order: planned routes stop by stop; then households on routes the
 * planner can't plan (drivers), which keep their sheet route; then the
 * other deliveries, with no route; then the rows the planner never loaded
 * (backup copies, inactive, problems), unchanged.
 */
export function buildRouteRows(
  snapshot: Snapshot,
  routes: Route[],
  deliveries: Delivery[],
): RouteRows {
  const routed = new Set(
    routes.flatMap((r) => r.stops.map((s) => s.delivery.id)),
  );
  const unassigned = deliveries.filter((d) => !routed.has(d.id));

  const header = [...snapshot.header];
  const columns = findColumns(header);
  const width = Math.max(header.length, ...snapshot.rows.map((r) => r.length));
  // Sheets without Route/Stop columns get them, after the existing ones.
  let nextColumn = width;
  for (const [field, title] of [
    ["route", "Route"],
    ["stop", "Stop"],
  ] as const) {
    if (columns[field] === undefined) {
      columns[field] = nextColumn++;
      header[columns[field]] = title;
    }
  }
  const routeColumn = columns.route!;
  const stopColumn = columns.stop!;

  const originalRow = (rowNumber: number | undefined): unknown[] => {
    if (rowNumber === undefined) return [];
    return [...(snapshot.rows[rowNumber - snapshot.headerRow - 1] ?? [])];
  };

  function rowFor(delivery: Delivery): unknown[] {
    const row = originalRow(delivery.sheetRow);
    const isNew = delivery.sheetRow === undefined;
    const set = (field: Field, value: unknown) => {
      const column = columns[field];
      if (column !== undefined) row[column] = value;
    };

    for (const [field, key] of TEXT_FIELDS) {
      const column = columns[field];
      if (column === undefined) continue;
      const value = delivery[key] ?? "";
      if (isNew || cellText(row[column]) !== value) set(field, value);
    }

    const contactColumn = columns.contactMethod;
    if (
      contactColumn !== undefined &&
      (isNew ||
        parseContactMethod(cellText(row[contactColumn])) !==
          delivery.contactMethod)
    ) {
      set(
        "contactMethod",
        delivery.contactMethod ? CONTACT_LABELS[delivery.contactMethod] : "",
      );
    }

    // Only coordinates someone pinned by hand are rewritten (e.g. dragged
    // on the map); a blank cell means "look the address up" and stays so.
    for (const [field, value] of [
      ["latitude", delivery.latitude],
      ["longitude", delivery.longitude],
    ] as const) {
      const column = columns[field];
      if (column !== undefined && cellText(row[column]) !== "") {
        if (Number(cellText(row[column])) !== value) set(field, value);
      }
    }
    return row;
  }

  const values: unknown[][] = [header];
  const rowByDeliveryId: Record<string, number> = {};
  const push = (row: unknown[], delivery?: Delivery) => {
    values.push(row);
    if (delivery) rowByDeliveryId[delivery.id] = values.length;
  };

  for (const route of routes) {
    route.stops.forEach(({ delivery }, index) => {
      const row = rowFor(delivery);
      row[routeColumn] = route.name;
      row[stopColumn] = index + 1;
      push(row, delivery);
    });
  }

  const unplannable = unassigned.filter(
    (d) => d.pantryRoute && !routeTypeFromName(d.pantryRoute),
  );
  for (const delivery of unplannable) push(rowFor(delivery), delivery);

  for (const delivery of unassigned) {
    if (unplannable.includes(delivery)) continue;
    const row = rowFor(delivery);
    row[routeColumn] = "";
    row[stopColumn] = "";
    push(row, delivery);
  }

  const keptRows = snapshot.keptRows.map((rowNumber) => {
    push(originalRow(rowNumber));
    return values.length;
  });

  return { values, rowByDeliveryId, keptRows };
}
