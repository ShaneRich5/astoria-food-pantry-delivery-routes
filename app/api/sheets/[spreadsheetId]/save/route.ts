import {
  bearerToken,
  PRIVATE,
  sheetErrorResponse,
  signInRequired,
} from "@/lib/sheets/apiResponses";
import {
  saveRoutesToSheet,
  type SaveRequest,
} from "@/lib/sheets/saveRoutesToSheet";

function isSaveRequest(body: unknown, spreadsheetId: string): boolean {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Partial<SaveRequest>;
  return (
    (b.mode === "new-tab" || b.mode === "overwrite") &&
    b.sheet?.spreadsheetId === spreadsheetId &&
    Array.isArray(b.sheet.rows) &&
    Array.isArray(b.sheet.keptRows) &&
    Array.isArray(b.routes) &&
    Array.isArray(b.deliveries)
  );
}

/**
 * Writes the plan back to the sheet as the signed-in viewer, either to a
 * new tab or over the tab it came from (see saveRoutesToSheet).
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/sheets/[spreadsheetId]/save">,
) {
  const token = bearerToken(request);
  if (!token) return signInRequired();

  const { spreadsheetId } = await ctx.params;
  const body: unknown = await request.json().catch(() => null);
  if (!isSaveRequest(body, spreadsheetId)) {
    return Response.json(
      { error: "That isn't a plan the planner can save.", code: "invalid" },
      { status: 400, headers: PRIVATE },
    );
  }

  try {
    const result = await saveRoutesToSheet(token, body as SaveRequest);
    return Response.json(result, { headers: PRIVATE });
  } catch (error) {
    return sheetErrorResponse(error, "Saving routes to Google Sheets");
  }
}
