import { createHash } from "node:crypto";

const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

/**
 * Why a Sheets request failed. `unauthorized`: the viewer's Google sign-in
 * expired. `no_access`: the viewer can't open the sheet, or hasn't picked it
 * for this app yet (the app only sees sheets each person picks). `not_found`:
 * no such tab.
 */
export type SheetAccessCode =
  "unauthorized" | "no_access" | "not_found" | "failed";

/** The sheet couldn't be read or written. The message says what to fix. */
export class SheetAccessError extends Error {
  constructor(
    message: string,
    readonly code: SheetAccessCode,
  ) {
    super(message);
  }
}

export interface SheetTab {
  gid: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetInfo {
  title: string;
  tabs: SheetTab[];
}

/**
 * Calls the Sheets API as the signed-in viewer. Every request uses their
 * own access token, so the app can only reach sheets they can. Server-side
 * only; the token is never stored.
 */
async function sheetsFetch<T>(
  token: string,
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  const response = await fetch(`${SHEETS_API}/${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    // Staff edit the sheet between loads — never serve a stale copy.
    cache: "no-store",
  });
  if (!response.ok) {
    throw describeSheetsError(response.status, await response.text());
  }
  return (await response.json()) as T;
}

function describeSheetsError(status: number, body: string): SheetAccessError {
  if (status === 401) {
    return new SheetAccessError(
      "Your Google sign-in expired — sign in again.",
      "unauthorized",
    );
  }
  if (
    status === 403 &&
    /has not been used|is disabled|SERVICE_DISABLED/i.test(body)
  ) {
    return new SheetAccessError(
      "The Google Sheets API isn't enabled for this app's Google Cloud project — enable it under APIs & Services.",
      "failed",
    );
  }
  if (status === 403 || status === 404) {
    return new SheetAccessError(
      "You don't have access to this sheet, or haven't picked it for the planner yet.",
      "no_access",
    );
  }
  if (status === 400 && /Unable to parse range/i.test(body)) {
    return new SheetAccessError("That tab no longer exists.", "not_found");
  }
  return new SheetAccessError(
    `Google Sheets request failed (${status}).`,
    "failed",
  );
}

/** A tab name as an A1 range: 'Routes Oct 24' (quotes doubled inside). */
function tabRange(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

function idPath(spreadsheetId: string): string {
  return encodeURIComponent(spreadsheetId);
}

export async function getSpreadsheetInfo(
  token: string,
  spreadsheetId: string,
): Promise<SpreadsheetInfo> {
  const data = await sheetsFetch<{
    properties: { title: string };
    sheets: {
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  }>(
    token,
    `${idPath(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`,
  );
  return {
    title: data.properties.title,
    tabs: data.sheets.map(({ properties: p }) => ({
      gid: p.sheetId,
      title: p.title,
      rowCount: p.gridProperties?.rowCount ?? 0,
      columnCount: p.gridProperties?.columnCount ?? 0,
    })),
  };
}

/** "Deliveries!A1:J120" → 1, "'Delivery List'!B3:H40" → 3. */
function firstRowOf(range: string | undefined): number {
  const match = range?.match(/!\$?[A-Z]+\$?(\d+)/);
  return match ? Number(match[1]) : 1;
}

/**
 * Reads every cell in a tab, unformatted (so coordinates keep their full
 * precision regardless of how the column is displayed).
 */
export async function readTabValues(
  token: string,
  spreadsheetId: string,
  tabTitle: string,
): Promise<{ values: unknown[][]; firstRow: number; version: string }> {
  const range = encodeURIComponent(tabRange(tabTitle));
  const data = await sheetsFetch<{ range?: string; values?: unknown[][] }>(
    token,
    `${idPath(spreadsheetId)}/values/${range}?valueRenderOption=UNFORMATTED_VALUE&majorDimension=ROWS`,
  );
  const values = data.values ?? [];
  return {
    values,
    firstRow: firstRowOf(data.range),
    version: createHash("sha256")
      .update(JSON.stringify(values))
      .digest("hex")
      .slice(0, 16),
  };
}

/** Adds an empty tab with a frozen header row and returns it. */
export async function addTab(
  token: string,
  spreadsheetId: string,
  title: string,
  size: { rows: number; columns: number },
): Promise<SheetTab> {
  const rowCount = Math.max(size.rows, 100);
  const columnCount = Math.max(size.columns, 26);
  const data = await sheetsFetch<{
    replies: { addSheet: { properties: { sheetId: number; title: string } } }[];
  }>(token, `${idPath(spreadsheetId)}:batchUpdate`, {
    method: "POST",
    body: {
      requests: [
        {
          addSheet: {
            properties: {
              title,
              gridProperties: { rowCount, columnCount, frozenRowCount: 1 },
            },
          },
        },
      ],
    },
  });
  const { sheetId, title: added } = data.replies[0].addSheet.properties;
  return { gid: sheetId, title: added, rowCount, columnCount };
}

/** Grows a tab so `rows` × `columns` cells fit: writing past the edge of
 * a tab fails rather than extending it. */
async function ensureTabSize(
  token: string,
  spreadsheetId: string,
  tab: SheetTab,
  rows: number,
  columns: number,
): Promise<void> {
  const requests = [];
  if (rows > tab.rowCount) {
    requests.push({
      appendDimension: {
        sheetId: tab.gid,
        dimension: "ROWS",
        length: rows - tab.rowCount,
      },
    });
  }
  if (columns > tab.columnCount) {
    requests.push({
      appendDimension: {
        sheetId: tab.gid,
        dimension: "COLUMNS",
        length: columns - tab.columnCount,
      },
    });
  }
  if (requests.length === 0) return;
  await sheetsFetch(token, `${idPath(spreadsheetId)}:batchUpdate`, {
    method: "POST",
    body: { requests },
  });
}

/**
 * Writes `values` to the top-left of a tab, replacing what was there. Cells
 * outside `values` but inside `clear` (the tab's old extent) are emptied, in
 * the same request so the tab is never half-written.
 */
export async function writeTabValues(
  token: string,
  spreadsheetId: string,
  tab: SheetTab,
  values: unknown[][],
  clear: { rows: number; columns: number } = { rows: 0, columns: 0 },
): Promise<void> {
  const rows = Math.max(values.length, clear.rows);
  const columns = Math.max(clear.columns, ...values.map((row) => row.length));
  await ensureTabSize(token, spreadsheetId, tab, rows, columns);

  const padded = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: columns }, (_, c) => values[r]?.[c] ?? ""),
  );
  const range = encodeURIComponent(tabRange(tab.title));
  // RAW, so "1-2" or "(555) 555-0101" stay text instead of becoming dates
  // or numbers.
  await sheetsFetch(
    token,
    `${idPath(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    {
      method: "PUT",
      body: {
        range: tabRange(tab.title),
        majorDimension: "ROWS",
        values: padded,
      },
    },
  );
}
