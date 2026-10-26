import Papa from "papaparse";
import { uniqueId } from "./ids";
import type { Delivery } from "./types";

export interface CsvParseResult {
  deliveries: Delivery[];
  /** One message per skipped row, e.g. "Row 4: invalid latitude". */
  errors: string[];
}

/** Reads one column by any of several accepted header spellings. */
function readField(
  row: Record<string, string>,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const value = row[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

function parseCoordinate(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parses a delivery list CSV, the way an export from the pantry's own
 * Google Sheet is expected to look: human-friendly headers (case- and
 * spacing-insensitive), with `name`/`address`/`latitude`/`longitude`
 * required and everything else optional. Invalid rows are skipped and
 * reported rather than aborting the whole import.
 */
export function parseDeliveriesCsv(csvText: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  const deliveries: Delivery[] = [];
  const errors: string[] = [...parsed.errors.map((e) => e.message)];

  parsed.data.forEach((row, index) => {
    const rowNumber = index + 2; // +1 for 0-index, +1 for the header row.
    const recipientName = readField(row, "name", "recipient", "recipientname");
    const address = readField(row, "address");
    const latitude = parseCoordinate(readField(row, "latitude", "lat"));
    const longitude = parseCoordinate(
      readField(row, "longitude", "lng", "lon"),
    );

    if (!recipientName || !address || latitude === null || longitude === null) {
      errors.push(
        `Row ${rowNumber}: missing or invalid name/address/latitude/longitude`,
      );
      return;
    }

    const delivery: Delivery = {
      id: uniqueId("csv"),
      recipientName,
      address,
      latitude,
      longitude,
    };
    const phone = readField(row, "phone", "phonenumber");
    if (phone) delivery.phone = phone;
    const language = readField(row, "language", "languagepreference");
    if (language) delivery.language = language;
    const instructions = readField(row, "instructions", "deliveryinstructions");
    if (instructions) delivery.deliveryInstructions = instructions;
    const notes = readField(row, "notes");
    if (notes) delivery.notes = notes;

    deliveries.push(delivery);
  });

  return { deliveries, errors };
}
