import { JWT } from "google-auth-library";

const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const READ_ONLY_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const DEFAULT_RANGE = "Deliveries";

export interface SheetsConfig {
  clientEmail: string;
  privateKey: string;
  spreadsheetId: string;
  /** A tab name ("Deliveries") or A1 range ("'Delivery List'!A1:J"). */
  range: string;
}

/** The sheet couldn't be read. The message says what to fix. */
export class SheetAccessError extends Error {}

/**
 * Reads the Google Sheets settings from the environment, or returns null
 * when they aren't all set. Server-side only — never import this from a
 * "use client" file.
 */
export function getSheetsConfig(): SheetsConfig | null {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!clientEmail || !privateKey || !spreadsheetId) return null;

  return {
    clientEmail,
    // Env var UIs (Vercel's included) often store the key's line breaks as
    // a literal "\n"; the PEM only parses with real ones.
    privateKey: privateKey.replace(/\\n/g, "\n"),
    spreadsheetId,
    range: process.env.GOOGLE_SHEETS_RANGE || DEFAULT_RANGE,
  };
}

// Reused across requests on a warm server so its access token (valid for
// an hour) is too, instead of signing in again on every load.
let authClient: { email: string; key: string; jwt: JWT } | null = null;

function getAuthClient(config: SheetsConfig): JWT {
  if (
    authClient?.email !== config.clientEmail ||
    authClient.key !== config.privateKey
  ) {
    authClient = {
      email: config.clientEmail,
      key: config.privateKey,
      jwt: new JWT({
        email: config.clientEmail,
        key: config.privateKey,
        scopes: [READ_ONLY_SCOPE],
      }),
    };
  }
  return authClient.jwt;
}

/** "Deliveries!A1:J120" → 1, "'Delivery List'!B3:H40" → 3. */
function firstRowOf(range: string | undefined): number {
  const match = range?.match(/!\$?[A-Z]+\$?(\d+)/);
  return match ? Number(match[1]) : 1;
}

function describeSheetsError(
  status: number,
  body: string,
  config: SheetsConfig,
): string {
  if (
    status === 403 &&
    /has not been used|is disabled|SERVICE_DISABLED/i.test(body)
  ) {
    return "The Google Sheets API isn't enabled for the service account's Google Cloud project — enable it under APIs & Services.";
  }
  if (status === 403) {
    return `The service account can't open the sheet — share it with ${config.clientEmail} as a Viewer.`;
  }
  if (status === 404) {
    return "Spreadsheet not found — check GOOGLE_SHEETS_SPREADSHEET_ID (the long ID in the sheet's URL, between /d/ and /edit).";
  }
  if (status === 400 && /Unable to parse range/i.test(body)) {
    return `The sheet has no tab called "${config.range}" — rename the tab to "Deliveries" or set GOOGLE_SHEETS_RANGE.`;
  }
  return `Google Sheets request failed (${status}).`;
}

/**
 * Reads every cell in the configured range, unformatted (so coordinates
 * keep their full precision regardless of how the column is displayed).
 * Server-side only.
 */
export async function readSheetValues(
  config: SheetsConfig,
): Promise<{ values: unknown[][]; firstRow: number }> {
  let token: string | null | undefined;
  try {
    ({ token } = await getAuthClient(config).getAccessToken());
  } catch (error) {
    throw new SheetAccessError(
      `Couldn't sign in to Google as the service account — check GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY. (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  if (!token) {
    throw new SheetAccessError(
      "Google didn't return an access token for the service account.",
    );
  }

  const url = new URL(
    `${SHEETS_API}/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(config.range)}`,
  );
  url.searchParams.set("valueRenderOption", "UNFORMATTED_VALUE");
  url.searchParams.set("majorDimension", "ROWS");

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    // Staff edit the sheet between loads — never serve a stale copy.
    cache: "no-store",
  });
  if (!response.ok) {
    throw new SheetAccessError(
      describeSheetsError(response.status, await response.text(), config),
    );
  }

  const data = (await response.json()) as {
    range?: string;
    values?: unknown[][];
  };
  return { values: data.values ?? [], firstRow: firstRowOf(data.range) };
}
