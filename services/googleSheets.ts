import type { DeliveryLoadResult } from "@/lib/sheets/types";
import type { Delivery, Route } from "@/lib/types";

/** Sample deliveries near Astoria Food Pantry, shown until Google Sheets is
 * configured. */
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

function failedLoad(error: string): DeliveryLoadResult {
  return {
    source: "sheet",
    dataSet: "sheet",
    deliveries: [],
    issues: [],
    skippedInactive: 0,
    error,
  };
}

/**
 * Loads the delivery list. In development, real recipients from the
 * gitignored data/deliveries.local.json win when that file exists.
 * Otherwise it reads Google Sheets (via /api/deliveries, which holds the
 * credentials), falling back to the sample deliveries above only when
 * Sheets isn't configured — never on an error, so a broken sheet can't
 * quietly turn into fake data.
 */
export async function loadDeliveries(): Promise<DeliveryLoadResult> {
  if (process.env.NODE_ENV === "development") {
    const local = await loadLocalDeliveries();
    if (local) return local;
  }

  let response: Response;
  try {
    response = await fetch("/api/deliveries", { cache: "no-store" });
  } catch {
    return failedLoad("Couldn't reach the server to load deliveries.");
  }

  const body = (await response.json().catch(() => null)) as
    (Partial<DeliveryLoadResult> & { code?: string }) | null;

  if (response.status === 503 && body?.code === "not_configured") {
    return {
      source: "sample",
      dataSet: "mock",
      deliveries: MOCK_DELIVERIES.map((d) => ({ ...d })),
      issues: [],
      skippedInactive: 0,
    };
  }
  if (!response.ok || !body?.deliveries) {
    return failedLoad(
      body?.error ?? `Loading deliveries failed (${response.status}).`,
    );
  }

  return {
    source: "sheet",
    dataSet: "sheet",
    deliveries: body.deliveries,
    issues: body.issues ?? [],
    skippedInactive: body.skippedInactive ?? 0,
  };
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
    return {
      source: "local",
      dataSet: `local:${body.version}`,
      deliveries: body.deliveries,
      issues: [],
      skippedInactive: 0,
    };
  } catch {
    return null;
  }
}

/** Save finalized routes back to Google Sheets. Currently logs to console. */
export async function saveRoutes(routes: Route[]): Promise<void> {
  await delay(300);
  console.log(
    "[googleSheets] saveRoutes",
    routes.map((r) => ({
      name: r.name,
      type: r.type,
      stops: r.stops.map((s) => s.delivery.id),
    })),
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
