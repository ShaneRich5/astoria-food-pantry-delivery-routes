import {
  bearerToken,
  PRIVATE,
  sheetErrorResponse,
  signInRequired,
} from "@/lib/sheets/apiResponses";
import { loadDeliveriesFromSheet } from "@/lib/sheets/loadDeliveriesFromSheet";

/** The first load of a long sheet geocodes every address; later loads are
 * served from the geocode cache and take a second or two. */
export const maxDuration = 60;

/**
 * Loads one tab of a delivery sheet (?tab=<gid>, or the first tab) as the
 * signed-in viewer. There is no app login: the viewer's own Google access
 * decides whether they can open it.
 */
export async function GET(
  request: Request,
  ctx: RouteContext<"/api/sheets/[spreadsheetId]">,
) {
  const token = bearerToken(request);
  if (!token) return signInRequired();

  const { spreadsheetId } = await ctx.params;
  const tab = new URL(request.url).searchParams.get("tab");
  const gid = tab !== null && /^\d+$/.test(tab) ? Number(tab) : undefined;

  try {
    const result = await loadDeliveriesFromSheet(token, { spreadsheetId, gid });
    return Response.json(result, { headers: PRIVATE });
  } catch (error) {
    return sheetErrorResponse(error, "Loading deliveries from Google Sheets");
  }
}
