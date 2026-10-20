import {
  geocodeAddress,
  isGeocodingConfigured,
} from "@/lib/geocoding/geoapify";
import type { Delivery } from "@/lib/types";
import { readSheetValues, type SheetsConfig } from "./googleSheetsClient";
import { parseDeliveryRows, type SheetRow } from "./parseDeliveryRows";
import type { SheetIssue } from "./types";

/** Geoapify's free tier allows 5 requests per second. */
const GEOCODE_CONCURRENCY = 4;

export interface SheetLoad {
  deliveries: Delivery[];
  issues: SheetIssue[];
  skippedInactive: number;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

function toDelivery(
  row: SheetRow,
  latitude: number,
  longitude: number,
): Delivery {
  const { rowNumber: _rowNumber, ...fields } = row;
  void _rowNumber;
  return { ...fields, latitude, longitude };
}

/**
 * Reads the delivery sheet and resolves every row to a map location: rows
 * with Latitude/Longitude filled in use them as-is, the rest are geocoded.
 * Rows that can't be placed are reported as issues, never silently dropped.
 * Server-side only.
 */
export async function loadDeliveriesFromSheet(
  config: SheetsConfig,
): Promise<SheetLoad> {
  const { values, firstRow } = await readSheetValues(config);
  const parsed = parseDeliveryRows(values, firstRow);
  const issues = [...parsed.issues];
  const canGeocode = isGeocodingConfigured();

  const placed = await mapWithConcurrency(
    parsed.rows,
    GEOCODE_CONCURRENCY,
    async (row): Promise<Delivery | null> => {
      if (row.latitude !== undefined && row.longitude !== undefined) {
        return toDelivery(row, row.latitude, row.longitude);
      }

      const issue = (severity: SheetIssue["severity"], message: string) =>
        issues.push({ row: row.rowNumber, severity, message });

      if (!canGeocode) {
        issue(
          "error",
          "No Latitude/Longitude, and address lookup isn't set up (GEOAPIFY_API_KEY is missing).",
        );
        return null;
      }

      try {
        const result = await geocodeAddress(row.address);
        if (result.status === "not_found") {
          issue(
            "error",
            `Couldn't find "${row.address}" — check the spelling, or fill in Latitude/Longitude.`,
          );
          return null;
        }
        if (!result.precise) {
          issue(
            "warning",
            `Only matched approximately ("${result.matched}") — check the pin, or fill in Latitude/Longitude.`,
          );
        }
        return toDelivery(row, result.latitude, result.longitude);
      } catch {
        issue("error", "Address lookup failed — try reloading in a minute.");
        return null;
      }
    },
  );

  return {
    deliveries: placed.filter((d): d is Delivery => d !== null),
    issues: issues.sort((a, b) => a.row - b.row),
    skippedInactive: parsed.skippedInactive,
  };
}
