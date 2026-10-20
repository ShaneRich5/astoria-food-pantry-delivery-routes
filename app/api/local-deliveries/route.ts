import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Delivery } from "@/lib/types";

/**
 * Real recipient data lives in data/deliveries.local.json, which is
 * gitignored. It is served in development only, so it never ships in a build
 * or a deployment.
 */
const DATA_FILE = path.join(process.cwd(), "data", "deliveries.local.json");

function isDelivery(value: unknown): value is Delivery {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.id === "string" &&
    typeof d.recipientName === "string" &&
    typeof d.address === "string" &&
    typeof d.latitude === "number" &&
    typeof d.longitude === "number"
  );
}

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  let raw: string;
  try {
    raw = await readFile(DATA_FILE, "utf8");
  } catch {
    // No local file: the client falls back to mock data.
    return new Response(null, { status: 204 });
  }

  let deliveries: unknown;
  try {
    deliveries = JSON.parse(raw);
  } catch {
    deliveries = null;
  }
  if (!Array.isArray(deliveries) || !deliveries.every(isDelivery)) {
    return Response.json(
      {
        error:
          "data/deliveries.local.json must be a JSON array of deliveries with id, recipientName, address, latitude and longitude",
      },
      { status: 500 },
    );
  }

  return Response.json({
    // Changes whenever the file does, so the planner reloads edited data.
    version: createHash("sha256").update(raw).digest("hex").slice(0, 12),
    deliveries,
  });
}
