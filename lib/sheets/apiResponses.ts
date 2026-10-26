import { SheetAccessError } from "./googleSheetsClient";
import { SheetFormatError } from "./parseDeliveryRows";
import { SheetConflictError } from "./saveRoutesToSheet";

// Responses carry people's names, addresses and phone numbers — keep them
// out of every shared cache between the server and the browser.
export const PRIVATE = { "Cache-Control": "private, no-store" };

/** The viewer's Google access token, sent as `Authorization: Bearer …`. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer (\S+)$/);
  return match ? match[1] : null;
}

export function signInRequired(): Response {
  return Response.json(
    { error: "Sign in with Google to open this sheet.", code: "unauthorized" },
    { status: 401, headers: PRIVATE },
  );
}

const STATUS_BY_CODE = {
  unauthorized: 401,
  no_access: 403,
  not_found: 404,
  failed: 502,
} as const;

/** Turns a failed sheet read or write into a response the planner can
 * show, with a `code` it can act on (e.g. "no_access" opens the picker). */
export function sheetErrorResponse(error: unknown, action: string): Response {
  if (error instanceof SheetAccessError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: STATUS_BY_CODE[error.code], headers: PRIVATE },
    );
  }
  if (error instanceof SheetFormatError) {
    return Response.json(
      { error: error.message, code: "format" },
      { status: 422, headers: PRIVATE },
    );
  }
  if (error instanceof SheetConflictError) {
    return Response.json(
      { error: error.message, code: "conflict" },
      { status: 409, headers: PRIVATE },
    );
  }
  console.error(`${action} failed`, error);
  return Response.json(
    { error: `${action} failed.`, code: "failed" },
    { status: 502, headers: PRIVATE },
  );
}
