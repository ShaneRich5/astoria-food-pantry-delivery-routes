import type { ContactMethod } from "@/lib/types";
import type { SheetIssue } from "./types";

/** A sheet row that passed validation. Coordinates are absent when the
 * sheet left Latitude/Longitude blank and the address still needs
 * geocoding. */
export interface SheetRow {
  rowNumber: number;
  id: string;
  recipientName: string;
  address: string;
  unit?: string;
  phone?: string;
  altPhone?: string;
  contactMethod?: ContactMethod;
  language?: string;
  deliveryInstructions?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  /** The Route column, e.g. "Walker 3". */
  route?: string;
  /** The Stop column: this row's place on its route. */
  stop?: number;
}

export interface ParsedSheet {
  rows: SheetRow[];
  issues: SheetIssue[];
  skippedInactive: number;
  skippedBackups: number;
  /** Rows not loaded (inactive, backup copies, problems), to write back
   * unchanged. */
  keptRows: number[];
}

/** The sheet can't be read as a delivery list at all (e.g. no header row). */
export class SheetFormatError extends Error {}

export type Field =
  | "id"
  | "route"
  | "stop"
  | "name"
  | "address"
  | "unit"
  | "phone"
  | "altPhone"
  | "contactMethod"
  | "language"
  | "instructions"
  | "notes"
  | "latitude"
  | "longitude"
  | "active"
  | "backup";

export type Columns = Partial<Record<Field, number>>;

/**
 * Accepted header spellings per field, compared after lowercasing and
 * stripping everything but letters and digits — so "Delivery Instructions",
 * "delivery_instructions" and "DeliveryInstructions" all match.
 */
const HEADER_ALIASES: Record<Field, string[]> = {
  id: ["id", "householdid", "clientid", "recipientid"],
  route: ["route", "routename"],
  stop: ["stop", "stopnumber", "stopno"],
  name: ["name", "recipient", "recipientname", "household", "householdname"],
  address: ["address", "streetaddress", "deliveryaddress"],
  unit: ["unit", "apt", "apartment", "aptunit", "floor"],
  phone: ["phone", "phone1", "phonenumber", "telephone", "mobile"],
  altPhone: ["phone2", "altphone", "alternatephone", "secondphone"],
  contactMethod: ["callortext", "contactmethod", "contact", "preferredcontact"],
  language: ["language", "languages", "preferredlanguage"],
  instructions: ["deliveryinstructions", "instructions"],
  notes: ["notes", "note", "internalnotes"],
  latitude: ["latitude", "lat"],
  longitude: ["longitude", "lng", "lon", "long"],
  active: ["active", "include"],
  // Also any header starting with "backup", e.g. "Backup for Driver 1".
  backup: ["backup"],
};

const INACTIVE_VALUES = new Set([
  "false",
  "no",
  "n",
  "0",
  "inactive",
  "paused",
]);

const BACKUP_VALUES = new Set(["true", "yes", "y", "x", "1"]);

function normalizeHeader(cell: unknown): string {
  return cellText(cell)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Sheets returns numbers and booleans as-is with UNFORMATTED_VALUE. */
export function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  return String(cell).trim();
}

/** "Call", "Text", "Either"/"Both"; anything else ("Unknown") is unset. */
export function parseContactMethod(text: string): ContactMethod | undefined {
  const value = text.toLowerCase();
  if (value === "call") return "call";
  if (value === "text") return "text";
  if (["either", "both", "call or text", "call/text"].includes(value)) {
    return "either";
  }
  return undefined;
}

export function findColumns(header: unknown[]): Columns {
  const normalized = header.map(normalizeHeader);
  const columns: Columns = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [
    Field,
    string[],
  ][]) {
    const index = normalized.findIndex((h) => aliases.includes(h));
    if (index !== -1) columns[field] = index;
  }
  if (columns.backup === undefined) {
    const index = normalized.findIndex((h) => h.startsWith("backup"));
    if (index !== -1) columns.backup = index;
  }
  return columns;
}

export function parseCoordinate(text: string, min: number, max: number) {
  // Number("") is 0, which would quietly put a half-filled row at the
  // equator or prime meridian instead of flagging it.
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/**
 * Turns raw sheet values (row 0 is the header) into validated delivery
 * rows. A bad row becomes an issue and is skipped rather than failing the
 * whole load; only a missing header or missing Name/Address columns throw.
 *
 * @param firstRowNumber The sheet row the header sits on, so issue row
 *   numbers match what staff see in Google Sheets.
 */
export function parseDeliveryRows(
  values: unknown[][],
  firstRowNumber = 1,
): ParsedSheet {
  const [header, ...body] = values;
  if (!header || header.every((cell) => cellText(cell) === "")) {
    throw new SheetFormatError(
      "The sheet is empty — the first row should be a header row with at least Name and Address columns.",
    );
  }

  const columns = findColumns(header);
  const missing = (["name", "address"] as const).filter(
    (field) => columns[field] === undefined,
  );
  if (missing.length > 0) {
    const found = header.map(cellText).filter(Boolean).join(", ");
    throw new SheetFormatError(
      `The header row needs ${missing.map((f) => (f === "name" ? "a Name" : "an Address")).join(" and ")} column — found: ${found}.`,
    );
  }

  const rows: SheetRow[] = [];
  const issues: SheetIssue[] = [];
  const keptRows: number[] = [];
  const firstRowById = new Map<string, number>();
  let skippedInactive = 0;
  let skippedBackups = 0;

  body.forEach((cells, index) => {
    const rowNumber = firstRowNumber + 1 + index;
    const get = (field: Field) => {
      const column = columns[field];
      return column === undefined ? "" : cellText(cells[column]);
    };

    if (cells.every((cell) => cellText(cell) === "")) return;

    if (INACTIVE_VALUES.has(get("active").toLowerCase())) {
      skippedInactive++;
      keptRows.push(rowNumber);
      return;
    }
    // The same household again on a backup route. The planner shows each
    // household once, on its main route; saving keeps this row as it is.
    if (BACKUP_VALUES.has(get("backup").toLowerCase())) {
      skippedBackups++;
      keptRows.push(rowNumber);
      return;
    }

    const error = (message: string) => {
      issues.push({ row: rowNumber, severity: "error", message });
      keptRows.push(rowNumber);
    };

    const recipientName = get("name");
    const address = get("address");
    if (!recipientName || !address) {
      error(
        !recipientName && !address
          ? "Missing name and address."
          : !recipientName
            ? "Missing name."
            : "Missing address.",
      );
      return;
    }

    const latText = get("latitude");
    const lngText = get("longitude");
    let latitude: number | undefined;
    let longitude: number | undefined;
    if (latText || lngText) {
      const lat = parseCoordinate(latText, -90, 90);
      const lng = parseCoordinate(lngText, -180, 180);
      if (lat === null || lng === null) {
        error(
          "Latitude and Longitude must both be numbers — or leave both blank to look the address up automatically.",
        );
        return;
      }
      latitude = lat;
      longitude = lng;
    }

    const id = get("id") || `row-${rowNumber}`;
    const duplicateOf = firstRowById.get(id);
    if (duplicateOf !== undefined) {
      error(`Duplicate ID "${id}" (also on row ${duplicateOf}).`);
      return;
    }
    firstRowById.set(id, rowNumber);

    const row: SheetRow = { rowNumber, id, recipientName, address };
    const unit = get("unit");
    if (unit) row.unit = unit;
    const phone = get("phone");
    if (phone) row.phone = phone;
    const altPhone = get("altPhone");
    if (altPhone) row.altPhone = altPhone;
    const contactMethod = parseContactMethod(get("contactMethod"));
    if (contactMethod) row.contactMethod = contactMethod;
    const language = get("language");
    if (language) row.language = language;
    const instructions = get("instructions");
    if (instructions) row.deliveryInstructions = instructions;
    const notes = get("notes");
    if (notes) row.notes = notes;
    if (latitude !== undefined && longitude !== undefined) {
      row.latitude = latitude;
      row.longitude = longitude;
    }
    const route = get("route");
    if (route) row.route = route;
    const stop = Number(get("stop") || NaN);
    if (Number.isFinite(stop)) row.stop = stop;
    rows.push(row);
  });

  return { rows, issues, skippedInactive, skippedBackups, keptRows };
}
