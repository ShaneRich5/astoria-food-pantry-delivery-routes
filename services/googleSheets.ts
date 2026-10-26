import {
  forgetAccessToken,
  getAccessToken,
  GoogleAuthError,
  pickSpreadsheet,
} from "@/lib/google/googleAuth";
import type { SaveRequest, SaveResult } from "@/lib/sheets/saveRoutesToSheet";
import type { SheetRef } from "@/lib/sheets/sheetLink";
import type { DeliveryLoadResult } from "@/lib/sheets/types";
import type { Delivery } from "@/lib/types";

/** Sample deliveries near Astoria Food Pantry, shown until a sheet is
 * connected. */
const MOCK_DELIVERIES: Delivery[] = [
  {
    id: "1",
    recipientName: "Maria Garcia",
    address: "23-10 31st St, Astoria, NY 11105",
    unit: "Apt 2B",
    latitude: 40.7682,
    longitude: -73.9145,
    phone: "718-555-0101",
    contactMethod: "text",
    language: "Spanish",
  },
  {
    id: "2",
    recipientName: "James O'Brien",
    address: "28-15 Steinway St, Astoria, NY 11103",
    latitude: 40.7648,
    longitude: -73.9138,
    phone: "718-555-0102",
    altPhone: "917-555-0122",
    contactMethod: "call",
  },
  {
    id: "3",
    recipientName: "Fatima Hassan",
    address: "32-20 Broadway, Astoria, NY 11106",
    latitude: 40.7615,
    longitude: -73.9182,
    unit: "Basement",
    contactMethod: "either",
    language: "Arabic, English",
    deliveryInstructions: "Ring bell twice",
    notes: "Prefers halal-only items when available",
  },
  {
    id: "4",
    recipientName: "Robert Chen",
    address: "24-50 35th Ave, Astoria, NY 11103",
    latitude: 40.7671,
    longitude: -73.9112,
  },
  {
    id: "5",
    recipientName: "Elena Popov",
    address: "30-05 34th Ave, Astoria, NY 11103",
    latitude: 40.7635,
    longitude: -73.9155,
    phone: "718-555-0105",
    language: "Russian",
  },
  {
    id: "6",
    recipientName: "David Kim",
    address: "27-10 30th Ave, Astoria, NY 11102",
    latitude: 40.7655,
    longitude: -73.9198,
  },
  {
    id: "7",
    recipientName: "Ana Rodriguez",
    address: "22-15 30th Rd, Astoria, NY 11102",
    latitude: 40.7698,
    longitude: -73.9175,
    phone: "718-555-0107",
    language: "Spanish",
  },
  {
    id: "8",
    recipientName: "Michael Torres",
    address: "33-10 23rd Ave, Astoria, NY 11106",
    latitude: 40.7602,
    longitude: -73.9125,
  },
  {
    id: "9",
    recipientName: "Yuki Tanaka",
    address: "26-40 Ditmars Blvd, Astoria, NY 11105",
    latitude: 40.7712,
    longitude: -73.9108,
    language: "Japanese",
  },
  {
    id: "10",
    recipientName: "Patricia Walsh",
    address: "31-50 21st St, Long Island City, NY 11106",
    latitude: 40.7588,
    longitude: -73.9215,
    deliveryInstructions: "Leave with doorman",
    notes: "Uses a walker, avoid stairs if possible",
  },
  {
    id: "11",
    recipientName: "Ahmed Ibrahim",
    address: "29-10 Crescent St, Astoria, NY 11102",
    latitude: 40.7628,
    longitude: -73.9235,
    phone: "718-555-0111",
    language: "Arabic",
  },
  {
    id: "12",
    recipientName: "Susan Lee",
    address: "35-20 31st St, Astoria, NY 11106",
    latitude: 40.7575,
    longitude: -73.9168,
  },
  {
    id: "13",
    recipientName: "Carlos Mendez",
    address: "21-05 41st Ave, Astoria, NY 11101",
    latitude: 40.7705,
    longitude: -73.9085,
    phone: "718-555-0113",
    language: "Spanish",
  },
  {
    id: "14",
    recipientName: "Linda Nguyen",
    address: "34-15 12th St, Long Island City, NY 11106",
    latitude: 40.7562,
    longitude: -73.9258,
  },
  {
    id: "15",
    recipientName: "George Papadopoulos",
    address: "25-30 36th Ave, Astoria, NY 11103",
    latitude: 40.7662,
    longitude: -73.9098,
    phone: "718-555-0115",
    language: "Greek",
  },
];

function withoutPlan(
  source: "local" | "sample",
  dataSet: string,
  deliveries: Delivery[],
): DeliveryLoadResult {
  return {
    source,
    dataSet,
    deliveries,
    routes: [],
    unassigned: [],
    issues: [],
    skippedInactive: 0,
    skippedBackups: 0,
  };
}

/**
 * The deliveries to show when no sheet is connected: in development, real
 * recipients from the gitignored data/deliveries.local.json when that file
 * exists, and otherwise the sample deliveries above.
 */
export async function loadDeliveries(): Promise<DeliveryLoadResult> {
  if (process.env.NODE_ENV === "development") {
    const local = await loadLocalDeliveries();
    if (local) return local;
  }
  return withoutPlan(
    "sample",
    "mock",
    MOCK_DELIVERIES.map((d) => ({ ...d })),
  );
}

async function loadLocalDeliveries(): Promise<DeliveryLoadResult | null> {
  try {
    const response = await fetch("/api/local-deliveries");
    if (response.status === 204) return null;
    const body = (await response.json()) as {
      version?: string;
      deliveries?: Delivery[];
      error?: string;
    };
    if (!response.ok || !body.version || !body.deliveries) {
      console.warn("[deliveries] Ignoring local data:", body.error);
      return null;
    }
    return withoutPlan("local", `local:${body.version}`, body.deliveries);
  } catch {
    return null;
  }
}

export type SheetOutcome<T> =
  { ok: true; value: T } | { ok: false; code: string; error: string };

/**
 * Calls the planner's sheet API as the signed-in viewer, signing in first
 * if needed and once more if Google says the token expired.
 */
async function callAsViewer<T>(
  request: (token: string) => Promise<Response>,
): Promise<SheetOutcome<T>> {
  try {
    let response = await request(await getAccessToken());
    if (response.status === 401) {
      forgetAccessToken();
      response = await request(await getAccessToken());
    }
    const body = (await response.json().catch(() => null)) as
      (T & { error?: string; code?: string }) | null;
    if (!response.ok || !body) {
      return {
        ok: false,
        code: body?.code ?? "failed",
        error: body?.error ?? `The request failed (${response.status}).`,
      };
    }
    return { ok: true, value: body };
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      return { ok: false, code: "sign_in", error: error.message };
    }
    return { ok: false, code: "failed", error: "Couldn't reach the server." };
  }
}

function fetchSheet(ref: SheetRef) {
  const query = ref.gid === undefined ? "" : `?tab=${ref.gid}`;
  return callAsViewer<DeliveryLoadResult>((token) =>
    fetch(`/api/sheets/${encodeURIComponent(ref.spreadsheetId)}${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
  );
}

/**
 * Opens a sheet tab as the signed-in viewer. The planner can only see
 * sheets each viewer has picked once in Google's file picker, so the first
 * time someone opens a link, the picker comes up showing just that sheet.
 * Call it from a click handler: it may open Google's sign-in popup.
 */
export async function loadSheet(
  ref: SheetRef,
): Promise<SheetOutcome<DeliveryLoadResult>> {
  const first = await fetchSheet(ref);
  if (first.ok || first.code !== "no_access") return first;

  let picked: string | null;
  try {
    picked = await pickSpreadsheet(await getAccessToken(), ref.spreadsheetId);
  } catch (error) {
    return {
      ok: false,
      code: "sign_in",
      error:
        error instanceof GoogleAuthError
          ? error.message
          : "Google's file picker didn't open.",
    };
  }
  if (!picked) {
    return {
      ok: false,
      code: "no_access",
      error:
        "The sheet wasn't selected. If it didn't appear in the picker, your Google account doesn't have access to it — ask whoever owns it to share it with you.",
    };
  }
  // A different sheet picked from the picker's other folders has its own
  // tabs; open its first one.
  return fetchSheet(
    picked === ref.spreadsheetId ? ref : { spreadsheetId: picked },
  );
}

/** Lets the viewer browse their Drive for a sheet, then opens it. */
export async function chooseSheet(): Promise<SheetOutcome<DeliveryLoadResult> | null> {
  let picked: string | null;
  try {
    picked = await pickSpreadsheet(await getAccessToken());
  } catch (error) {
    return {
      ok: false,
      code: "sign_in",
      error:
        error instanceof GoogleAuthError
          ? error.message
          : "Google's file picker didn't open.",
    };
  }
  return picked ? fetchSheet({ spreadsheetId: picked }) : null;
}

/** Writes the plan back to its sheet (see saveRoutesToSheet). */
export function saveToSheet(
  request: SaveRequest,
): Promise<SheetOutcome<SaveResult>> {
  return callAsViewer<SaveResult>((token) =>
    fetch(
      `/api/sheets/${encodeURIComponent(request.sheet.spreadsheetId)}/save`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      },
    ),
  );
}

/**
 * Signs the viewer in to Google if they aren't already. Call it first thing
 * in a click handler, before any confirm(): browsers block the sign-in
 * popup once the click is no longer fresh.
 */
export async function signIn(): Promise<SheetOutcome<null>> {
  try {
    await getAccessToken();
    return { ok: true, value: null };
  } catch (error) {
    return {
      ok: false,
      code: "sign_in",
      error:
        error instanceof GoogleAuthError
          ? error.message
          : "Google sign-in failed.",
    };
  }
}
