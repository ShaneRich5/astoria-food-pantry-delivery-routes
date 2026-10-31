import type { GeocodeResult } from "./geoapify";

export type LookupOutcome = GeocodeResult | { status: "error"; error: string };

/** Client-side call to /api/geocode. */
export async function lookupAddress(address: string): Promise<LookupOutcome> {
  try {
    const response = await fetch(
      `/api/geocode?address=${encodeURIComponent(address)}`,
    );
    const body = (await response.json().catch(() => null)) as
      (GeocodeResult & { error?: string }) | null;
    if (!response.ok || !body) {
      return {
        status: "error",
        error: body?.error ?? `The lookup failed (${response.status}).`,
      };
    }
    return body;
  } catch {
    return { status: "error", error: "Couldn't reach the server." };
  }
}
