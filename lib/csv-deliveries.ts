import Papa from "papaparse";
import { uniqueId } from "./ids";
import { parseContactMethod } from "./sheets/parseDeliveryRows";
import type { Delivery } from "./types";

export interface CsvParseResult {
  deliveries: Delivery[];
  /** One message per skipped row, e.g. "Row 4: invalid latitude". */
  errors: string[];
  /**
   * Rows with a name and address but no coordinates at all. The caller
   * looks these up (see `lookupAddress`) and adds the ones it finds.
   */
  needsLookup: PendingCsvRow[];
}

export interface PendingCsvRow {
  /** 1-based spreadsheet row, counting the header, to match the errors. */
  rowNumber: number;
  /** The delivery minus its coordinates. */
  delivery: Omit<Delivery, "latitude" | "longitude">;
}

/**
 * Lowercased with everything but letters and digits stripped, so
 * "Delivery Instructions", "delivery_instructions" and
 * "DeliveryInstructions" all match.
 */
function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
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
 * Google Sheet is expected to look: human-friendly headers (case-,
 * spacing- and punctuation-insensitive), with `name` and `address` required, `latitude`/
 * `longitude` optional (rows without either come back in `needsLookup`), and
 * everything else optional. Invalid rows are skipped and reported rather
 * than aborting the whole import.
 */
export function parseDeliveriesCsv(csvText: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: normalizeHeader,
  });

  const deliveries: Delivery[] = [];
  const needsLookup: PendingCsvRow[] = [];
  const errors: string[] = [...parsed.errors.map((e) => e.message)];

  parsed.data.forEach((row, index) => {
    const rowNumber = index + 2; // +1 for 0-index, +1 for the header row.
    const recipientName = readField(row, "name", "recipient", "recipientname");
    const address = readField(row, "address");
    const latitude = parseCoordinate(readField(row, "latitude", "lat"));
    const longitude = parseCoordinate(
      readField(row, "longitude", "lng", "lon"),
    );

    const hasCoordinates = latitude !== null && longitude !== null;
    const noCoordinates =
      !readField(row, "latitude", "lat") &&
      !readField(row, "longitude", "lng", "lon");

    if (!recipientName || !address || (!hasCoordinates && !noCoordinates)) {
      errors.push(
        `Row ${rowNumber}: missing or invalid name/address/latitude/longitude`,
      );
      return;
    }

    const delivery: Omit<Delivery, "latitude" | "longitude"> = {
      id: uniqueId("csv"),
      recipientName,
      address,
    };
    const unit = readField(row, "unit", "apt", "apartment");
    if (unit) delivery.unit = unit;
    const phone = readField(row, "phone", "phone1", "phonenumber");
    if (phone) delivery.phone = phone;
    const altPhone = readField(row, "phone2", "altphone", "alternatephone");
    if (altPhone) delivery.altPhone = altPhone;
    const contactMethod = parseContactMethod(
      readField(row, "callortext", "contactmethod") ?? "",
    );
    if (contactMethod) delivery.contactMethod = contactMethod;
    const language = readField(
      row,
      "language",
      "languages",
      "languagepreference",
    );
    if (language) delivery.language = language;
    const instructions = readField(row, "instructions", "deliveryinstructions");
    if (instructions) delivery.deliveryInstructions = instructions;
    const notes = readField(row, "notes");
    if (notes) delivery.notes = notes;
    const bags = Number(readField(row, "bags", "bagcount", "numberofbags"));
    if (Number.isInteger(bags) && bags > 0) delivery.bags = bags;

    if (hasCoordinates) {
      deliveries.push({ ...delivery, latitude, longitude });
    } else {
      needsLookup.push({ rowNumber, delivery });
    }
  });

  return { deliveries, errors, needsLookup };
}

/**
 * A CSV with every column the importer reads and one example row, for
 * people to fill in and import back. The example is a real Astoria address
 * so the file imports as is.
 */
export function buildDeliveriesCsvTemplate(): string {
  return Papa.unparse([
    {
      Name: "Example Recipient",
      Address: "23-10 31st St, Astoria, NY 11105",
      Unit: "Apt 2B",
      Latitude: 40.7682,
      Longitude: -73.9145,
      Bags: 1,
      Phone: "718-555-0100",
      "Phone 2": "",
      "Call or Text?": "Text",
      Languages: "English, Spanish",
      "Delivery Instructions": "Ring bell twice",
      Notes:
        "Replace this row with your own deliveries. Name and Address are required; leave Latitude and Longitude blank to have the address looked up.",
    },
  ]);
}
