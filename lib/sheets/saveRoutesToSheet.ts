import type { Delivery, Route } from "@/lib/types";
import { buildRouteRows } from "./buildRouteRows";
import {
  addTab,
  getSpreadsheetInfo,
  readTabValues,
  writeTabValues,
  type SheetTab,
} from "./googleSheetsClient";
import { findTab } from "./loadDeliveriesFromSheet";
import type { SheetSnapshot } from "./types";

export type SaveMode = "new-tab" | "overwrite";

export interface SaveRequest {
  mode: SaveMode;
  /** For a new tab: the name to give it ("(2)" is added if it's taken). */
  tabTitle?: string;
  sheet: SheetSnapshot;
  routes: Route[];
  deliveries: Delivery[];
}

export interface SaveResult {
  /** The tab as it now reads; later saves build on it. */
  sheet: SheetSnapshot;
  rowByDeliveryId: Record<string, number>;
}

/** The tab changed in Google Sheets after the plan was loaded. */
export class SheetConflictError extends Error {}

function uniqueTabTitle(wanted: string, tabs: SheetTab[]): string {
  // Tab names are unique regardless of case.
  const taken = new Set(tabs.map((t) => t.title.toLowerCase()));
  if (!taken.has(wanted.toLowerCase())) return wanted;
  for (let n = 2; ; n++) {
    const title = `${wanted} (${n})`;
    if (!taken.has(title.toLowerCase())) return title;
  }
}

/**
 * Writes the plan to its sheet as the signed-in viewer: into a new tab, or
 * over the tab it was loaded from — but only if nobody has edited that tab
 * since, so their changes aren't silently lost. Server-side only.
 */
export async function saveRoutesToSheet(
  token: string,
  request: SaveRequest,
): Promise<SaveResult> {
  const { sheet } = request;
  const info = await getSpreadsheetInfo(token, sheet.spreadsheetId);
  const built = buildRouteRows(sheet, request.routes, request.deliveries);
  const width = Math.max(...built.values.map((row) => row.length));

  let tab: SheetTab;
  let clear = { rows: 0, columns: 0 };
  if (request.mode === "overwrite") {
    tab = findTab(info, sheet.gid);
    const current = await readTabValues(token, sheet.spreadsheetId, tab.title);
    if (current.version !== sheet.version) {
      throw new SheetConflictError(
        `"${tab.title}" was edited in Google Sheets after you loaded it. Save to a new tab instead, or reload to pick up those edits (your routes will be cleared).`,
      );
    }
    clear = {
      rows: current.firstRow - 1 + current.values.length,
      columns: Math.max(0, ...current.values.map((row) => row.length)),
    };
  } else {
    const title = uniqueTabTitle(
      request.tabTitle?.trim() || "Routes",
      info.tabs,
    );
    tab = await addTab(token, sheet.spreadsheetId, title, {
      rows: built.values.length,
      columns: width,
    });
  }

  await writeTabValues(token, sheet.spreadsheetId, tab, built.values, clear);
  // Read back rather than trust what was sent, so the next overwrite's
  // version check compares like with like.
  const written = await readTabValues(token, sheet.spreadsheetId, tab.title);

  return {
    sheet: {
      ...sheet,
      gid: tab.gid,
      tabTitle: tab.title,
      version: written.version,
      headerRow: written.firstRow,
      header: written.values[0] ?? [],
      rows: written.values.slice(1),
      keptRows: built.keptRows,
    },
    rowByDeliveryId: built.rowByDeliveryId,
  };
}
