import {
  geocodeAddress,
  isGeocodingConfigured,
} from "@/lib/geocoding/geoapify";
import type { Delivery } from "@/lib/types";
import {
  getSpreadsheetInfo,
  readTabValues,
  SheetAccessError,
  type SheetTab,
  type SpreadsheetInfo,
} from "./googleSheetsClient";
import { parseDeliveryRows, type SheetRow } from "./parseDeliveryRows";
import { routesFromSheet } from "./routesFromSheet";
import { sheetDataSet, type SheetRef } from "./sheetLink";
import type { DeliveryLoadResult, SheetIssue } from "./types";

/** Geoapify's free tier allows 5 requests per second. */
const GEOCODE_CONCURRENCY = 4;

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
  const { rowNumber, route, stop: _stop, ...fields } = row;
  void _stop;
  const delivery: Delivery = {
    ...fields,
    latitude,
    longitude,
    sheetRow: rowNumber,
  };
  if (route) delivery.pantryRoute = route;
  return delivery;
}

/** The tab a link points at: its gid, or the first tab when it has none. */
export function findTab(info: SpreadsheetInfo, gid?: number): SheetTab {
  const tab =
    gid === undefined ? info.tabs[0] : info.tabs.find((t) => t.gid === gid);
  if (!tab) {
    throw new SheetAccessError(
      `"${info.title}" has no such tab any more — open the sheet again from its link in Google Sheets.`,
      "not_found",
    );
  }
  return tab;
}

/**
 * Reads one tab of a delivery sheet as the signed-in viewer and resolves
 * every row to a map location: rows with Latitude/Longitude filled in use
 * them as-is, the rest are geocoded. Rows that can't be placed are reported
 * as issues, never silently dropped. Server-side only.
 */
export async function loadDeliveriesFromSheet(
  token: string,
  ref: SheetRef,
): Promise<DeliveryLoadResult> {
  const info = await getSpreadsheetInfo(token, ref.spreadsheetId);
  const tab = findTab(info, ref.gid);
  const { values, firstRow, version } = await readTabValues(
    token,
    ref.spreadsheetId,
    tab.title,
  );
  const parsed = parseDeliveryRows(values, firstRow);
  const issues = [...parsed.issues];
  const keptRows = [...parsed.keptRows];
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
      const skip = (message: string) => {
        issue("error", message);
        keptRows.push(row.rowNumber);
        return null;
      };

      if (!canGeocode) {
        return skip(
          "No Latitude/Longitude, and address lookup isn't set up (GEOAPIFY_API_KEY is missing).",
        );
      }

      try {
        const result = await geocodeAddress(row.address);
        if (result.status === "not_found") {
          return skip(
            `Couldn't find "${row.address}" — check the spelling, or fill in Latitude/Longitude.`,
          );
        }
        if (!result.precise) {
          issue(
            "warning",
            `Only matched approximately ("${result.matched}") — check the pin, or fill in Latitude/Longitude.`,
          );
        }
        return toDelivery(row, result.latitude, result.longitude);
      } catch {
        return skip("Address lookup failed — try reloading in a minute.");
      }
    },
  );

  const loaded = parsed.rows.flatMap((row, index) => {
    const delivery = placed[index];
    return delivery ? [{ delivery, route: row.route, stop: row.stop }] : [];
  });
  const { routes, unassigned } = routesFromSheet(loaded);

  return {
    source: "sheet",
    dataSet: sheetDataSet({ spreadsheetId: ref.spreadsheetId, gid: tab.gid }),
    deliveries: loaded.map((l) => l.delivery),
    routes,
    unassigned,
    issues: issues.sort((a, b) => a.row - b.row),
    skippedInactive: parsed.skippedInactive,
    skippedBackups: parsed.skippedBackups,
    sheet: {
      spreadsheetId: ref.spreadsheetId,
      spreadsheetTitle: info.title,
      gid: tab.gid,
      tabTitle: tab.title,
      version,
      headerRow: firstRow,
      header: values[0] ?? [],
      rows: values.slice(1),
      keptRows: keptRows.sort((a, b) => a - b),
    },
  };
}
