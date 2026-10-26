/** A tab of a Google Sheet. `gid` is the tab's sheetId; unset means the
 * first tab. */
export interface SheetRef {
  spreadsheetId: string;
  gid?: number;
}

// Spreadsheet IDs are long runs of letters, digits, - and _.
const ID_PATTERN = /^[A-Za-z0-9_-]{20,}$/;

/**
 * Reads a pasted Google Sheets link
 * (https://docs.google.com/spreadsheets/d/<id>/edit?gid=<gid>#gid=<gid>)
 * or a bare spreadsheet ID. Returns null when it's neither.
 */
export function parseSheetLink(input: string): SheetRef | null {
  const text = input.trim();
  if (ID_PATTERN.test(text)) return { spreadsheetId: text };

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const match = url.pathname.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
  if (!match || !ID_PATTERN.test(match[1])) return null;

  // The tab is in the hash (#gid=…) when copied from the address bar, and in
  // the query (?gid=…) in some share links.
  const gidText =
    new URLSearchParams(url.hash.slice(1)).get("gid") ??
    url.searchParams.get("gid");
  const gid = gidText !== null ? Number(gidText) : NaN;
  return Number.isInteger(gid)
    ? { spreadsheetId: match[1], gid }
    : { spreadsheetId: match[1] };
}

/** The `?sheet=…&tab=…` query that opens this tab in the planner. */
export function plannerQuery(ref: SheetRef): string {
  const params = new URLSearchParams({ sheet: ref.spreadsheetId });
  if (ref.gid !== undefined) params.set("tab", String(ref.gid));
  return `?${params}`;
}

/** Reads the planner's own `?sheet=…&tab=…` query. */
export function sheetRefFromQuery(search: string): SheetRef | null {
  const params = new URLSearchParams(search);
  const spreadsheetId = params.get("sheet");
  if (!spreadsheetId || !ID_PATTERN.test(spreadsheetId)) return null;
  const gid = Number(params.get("tab") ?? NaN);
  return Number.isInteger(gid) ? { spreadsheetId, gid } : { spreadsheetId };
}

/** The tab in Google Sheets itself. */
export function googleSheetUrl(ref: SheetRef): string {
  const base = `https://docs.google.com/spreadsheets/d/${ref.spreadsheetId}/edit`;
  return ref.gid === undefined ? base : `${base}#gid=${ref.gid}`;
}

/** The data-set key a plan from this tab is saved under (see
 * DeliveryLoadResult.dataSet). */
export function sheetDataSet(ref: Required<SheetRef>): string {
  return `sheet:${ref.spreadsheetId}:${ref.gid}`;
}
