import {
  getSheetsConfig,
  SheetAccessError,
} from "@/lib/sheets/googleSheetsClient";
import { loadDeliveriesFromSheet } from "@/lib/sheets/loadDeliveriesFromSheet";
import { SheetFormatError } from "@/lib/sheets/parseDeliveryRows";

/** The first load of a long sheet geocodes every address; later loads are
 * served from the geocode cache and take a second or two. */
export const maxDuration = 60;

// The response is a list of people's names, addresses and phone numbers —
// keep it out of every shared cache between here and the browser.
const PRIVATE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const config = getSheetsConfig();
  if (!config) {
    return Response.json(
      { error: "Google Sheets isn't configured", code: "not_configured" },
      { status: 503, headers: PRIVATE },
    );
  }

  try {
    const result = await loadDeliveriesFromSheet(config);
    return Response.json(result, { headers: PRIVATE });
  } catch (error) {
    if (error instanceof SheetFormatError) {
      return Response.json(
        { error: error.message },
        { status: 422, headers: PRIVATE },
      );
    }
    if (error instanceof SheetAccessError) {
      return Response.json(
        { error: error.message },
        { status: 502, headers: PRIVATE },
      );
    }
    console.error("Loading deliveries from Google Sheets failed", error);
    return Response.json(
      { error: "Couldn't load deliveries from Google Sheets." },
      { status: 502, headers: PRIVATE },
    );
  }
}
