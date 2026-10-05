import type { SheetIssue } from "./types";

/** A sheet row that passed validation. Coordinates are absent when the
 * sheet left Latitude/Longitude blank and the address still needs
 * geocoding. */
export interface SheetRow {
  rowNumber: number;
  id: string;
  recipientName: string;
  address: string;
  phone?: string;
  language?: string;
  deliveryInstructions?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
}

export interface ParsedSheet {
  rows: SheetRow[];
  issues: SheetIssue[];
  skippedInactive: number;
}

/** The sheet can't be read as a delivery list at all (e.g. no header row). */
export class SheetFormatError extends Error {}

type Field =
  | "id"
  | "name"
  | "address"
  | "phone"
  | "language"
  | "instructions"
  | "notes"
  | "latitude"
  | "longitude"
  | "active";

/**
 * Accepted header spellings per field, compared after lowercasing and
 * stripping everything but letters and digits — so "Delivery Instructions",
 * "delivery_instructions" and "DeliveryInstructions" all match.
 */
const HEADER_ALIASES: Record<Field, string[]> = {
  id: ["id", "householdid", "clientid", "recipientid"],
  name: ["name", "recipient", "recipientname", "household", "householdname"],
  address: ["address", "streetaddress", "deliveryaddress"],
  phone: ["phone", "phonenumber", "telephone", "mobile"],
  language: ["language", "preferredlanguage", "languagepreference"],
  instructions: ["deliveryinstructions", "instructions"],
  notes: ["notes", "note", "internalnotes"],
  latitude: ["latitude", "lat"],
  longitude: ["longitude", "lng", "lon", "long"],
  active: ["active", "include"],
};

const INACTIVE_VALUES = new Set([
  "false",
  "no",
  "n",
  "0",
  "inactive",
  "paused",
]);

function normalizeHeader(cell: unknown): string {
  return cellText(cell)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Sheets returns numbers and booleans as-is with UNFORMATTED_VALUE. */
function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  return String(cell).trim();
}

function findColumns(header: unknown[]): Partial<Record<Field, number>> {
  const normalized = header.map(normalizeHeader);
  const columns: Partial<Record<Field, number>> = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [
    Field,
    string[],
  ][]) {
    const index = normalized.findIndex((h) => aliases.includes(h));
    if (index !== -1) columns[field] = index;
  }
  return columns;
}

function parseCoordinate(text: string, min: number, max: number) {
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
  const firstRowById = new Map<string, number>();
  let skippedInactive = 0;

  body.forEach((cells, index) => {
    const rowNumber = firstRowNumber + 1 + index;
    const get = (field: Field) => {
      const column = columns[field];
      return column === undefined ? "" : cellText(cells[column]);
    };

    if (cells.every((cell) => cellText(cell) === "")) return;

    if (INACTIVE_VALUES.has(get("active").toLowerCase())) {
      skippedInactive++;
      return;
    }

    const error = (message: string) =>
      issues.push({ row: rowNumber, severity: "error", message });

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
    const phone = get("phone");
    if (phone) row.phone = phone;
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
    rows.push(row);
  });

  return { rows, issues, skippedInactive };
}
